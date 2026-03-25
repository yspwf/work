import {
  Controller,
  Post,
  Body,
  Get,
  Param,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Queue } from 'bull';
import { InjectQueue } from '@nestjs/bull';
import { BalanceService } from './balance.service';
import { ProcessTransactionsDto } from './dto/process-transactions.dto';
import { BalanceResponseDto } from './dto/balance-response.dto';
import { TransactionTask } from '../entities/transaction-task.entity';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { v4 as uuidv4 } from 'uuid';
import { SpanService } from '../span/span.service';

@Controller('balance')
export class BalanceController {
  constructor(
    private balanceService: BalanceService,
    @InjectQueue('transactions') private transactionQueue: Queue,
    @InjectRepository(TransactionTask)
    private taskRepository: Repository<TransactionTask>,
    private spanService: SpanService,
  ) {}

  @Post('transactions/async')
  @HttpCode(HttpStatus.ACCEPTED)
  async processTransactionsAsync(@Body() body: ProcessTransactionsDto) {
    const taskId = uuidv4();
    const checkBalance =
      body.checkBalance !== undefined ? body.checkBalance : true;

    const { spanId, traceId } = await this.spanService.createSpan('apiAsync', {
      body,
    });

    const task = this.taskRepository.create({
      taskId,
      status: 'pending',
      transactions: body.transactions,
      checkBalance,
    });
    await this.taskRepository.save(task);

    await this.transactionQueue.add({ taskId, traceId, spanId });

    return { taskId, message: 'Transaction request accepted' };
  }

  @Post('transactions')
  @HttpCode(HttpStatus.OK)
  async processTransactionsSync(@Body() body: ProcessTransactionsDto) {
    const transactions = body.transactions.map((t) => ({
      userId: t.userId,
      amount: t.amount,
    }));
    const checkBalance =
      body.checkBalance !== undefined ? body.checkBalance : true;
    const { spanId } = await this.spanService.createSpan('apiSync', { body });
    try {
      const result = await this.balanceService.processTransactions(
        transactions,
        { checkBalance },
        spanId,
      );
      await this.spanService.endSpan(spanId, 'success');
      return result;
    } catch (error) {
      await this.spanService.endSpan(spanId, 'error', error.message);
      throw error;
    }
  }

  @Get('tasks/:taskId')
  async getTaskStatus(@Param('taskId') taskId: string) {
    const task = await this.taskRepository.findOne({ where: { taskId } });
    if (!task) return { status: 'not_found' };
    return {
      taskId: task.taskId,
      status: task.status,
      result: task.result,
      errorMessage: task.errorMessage,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
    };
  }

  @Get(':userId')
  async getBalance(
    @Param('userId') userId: string,
  ): Promise<BalanceResponseDto> {
    const balance = await this.balanceService.getBalance(userId);
    return { userId: balance.userId, balance: balance.balance };
  }
}
