import { Processor, Process } from '@nestjs/bull';
import { Job } from 'bull';
import { BalanceService } from '../balance/balance.service';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TransactionTask } from '../entities/transaction-task.entity';
import { SpanService } from '../span/span.service';
import { RedisLockService } from '../redis.server';

@Processor('transactions')
export class TransactionProcessor {
  constructor(
    private balanceService: BalanceService,
    @InjectRepository(TransactionTask)
    private taskRepository: Repository<TransactionTask>,
    private spanService: SpanService,
    private redisLockService: RedisLockService,
  ) {}

  @Process()
  async handleTransaction(
    job: Job<{ taskId: string; traceId?: string; spanId?: string }>,
  ) {
    const { taskId, spanId: parentSpanId } = job.data;
    const { spanId } = await this.spanService.createSpan(
      'queueConsumer',
      { taskId },
      parentSpanId,
    );

    try {
      // 1. 更新任务状态为 processing
      await this.taskRepository.update(
        { taskId },
        { status: 'processing', updatedAt: new Date() },
      );

      // 2. 获取任务详情
      const task = await this.taskRepository.findOne({ where: { taskId } });
      if (!task) throw new Error('Task not found');

      // 3. 提取用户 ID 并获取 Redis 锁
      const userIds = [
        ...new Set(task.transactions.map((t) => t.userId)),
      ].sort();
      const lockKeys = userIds.map((userId) => `lock:balance:${userId}`);
      const locks = await this.redisLockService.acquireLocks(lockKeys, 10000);
      if (!locks) {
        throw new Error('Failed to acquire Redis locks');
      }

      try {
        // 4. 执行余额更新
        const result = await this.balanceService.processTransactions(
          task.transactions.map((t) => ({
            userId: t.userId,
            amount: t.amount,
          })),
          { checkBalance: task.checkBalance },
          spanId,
        );

        // 5. 更新任务为成功
        await this.taskRepository.update(
          { taskId },
          {
            status: 'success',
            result: JSON.stringify(result) as any,
            updatedAt: new Date(),
          },
        );

        await this.spanService.endSpan(spanId, 'success');
      } finally {
        await this.redisLockService.releaseLocks(locks);
      }
    } catch (error) {
      await this.taskRepository.update(
        { taskId },
        {
          status: 'failed',
          errorMessage: error.message,
          updatedAt: new Date(),
        },
      );
      await this.spanService.endSpan(spanId, 'error', error.message);
      throw error;
    }
  }
}
