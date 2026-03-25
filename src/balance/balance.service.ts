import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Balance } from '../entities/balance-account.entity';
import { Transaction } from '../entities/balance-transaction.entity';
import { SpanService } from '../span/span.service';
import Decimal from 'decimal.js';

@Injectable()
export class BalanceService {
  constructor(
    @InjectDataSource() private dataSource: DataSource,
    @InjectRepository(Balance)
    private balanceRepository: Repository<Balance>,
    @InjectRepository(Transaction)
    private transactionRepository: Repository<Transaction>,
    private spanService: SpanService,
  ) {}

  
  async processTransactions(
    transactions: { userId: string; amount: number }[],
    options: { checkBalance?: boolean } = { checkBalance: true },
    parentSpanId?: string,
  ) {
    let spanId: string | undefined;
    if (parentSpanId) {
      const span = await this.spanService.createSpan(
        'processTransactions',
        { transactions, options },
        parentSpanId,
      );
      spanId = span.spanId;
    }

    try {
      if (!transactions.length) {
        if (spanId) await this.spanService.endSpan(spanId, 'success');
        return { success: true, message: 'No transactions to process' };
      }

      const queryRunner = this.dataSource.createQueryRunner();
      await queryRunner.connect();
      await queryRunner.startTransaction();

      try {
        const userIds = [...new Set(transactions.map((t) => t.userId))].sort();

        const balances: Balance[] = [];
        for (const userId of userIds) {
          let balance = await queryRunner.manager.findOne(Balance, {
            where: { userId },
          });

          if (!balance) {
            try {
              balance = queryRunner.manager.create(Balance, {
                userId,
                balance: 0,
              });
              await queryRunner.manager.save(balance);
            } catch (error) {
              balance = await queryRunner.manager.findOne(Balance, {
                where: { userId },
              });
            }
          }

          const lockedBalance = await queryRunner.manager.findOne(Balance, {
            where: { userId },
            lock: { mode: 'pessimistic_write' },
          });

          if (!lockedBalance) {
            throw new Error(`Unable to get balance for user ${userId}`);
          }
          balances.push(lockedBalance);
        }

        const balanceMap = new Map(balances.map((b) => [b.userId, b]));

        const netChanges = new Map<string, number>();
        for (const tx of transactions) {
          const current = new Decimal(
            netChanges.get(tx.userId) || new Decimal(0),
          );
          netChanges.set(tx.userId, current.plus(tx.amount).toNumber());
        }

        if (options.checkBalance) {
          for (const [userId, netChange] of netChanges) {
            const balance = balanceMap.get(userId);
            const newBalance = new Decimal(balance.balance)
              .add(netChange)
              .toNumber();
            if (newBalance < 0) {
              throw new HttpException(
                `Insufficient balance for user ${userId}: current ${balance.balance}, change ${netChange}`,
                HttpStatus.BAD_REQUEST,
              );
            }
          }
        }

        const transactionRecords: Transaction[] = [];
        for (const tx of transactions) {
          const balance = balanceMap.get(tx.userId);
          const oldBalance = balance.balance;
          const newBalance = new Decimal(oldBalance).add(tx.amount).toNumber();
          balance.balance = newBalance;

          transactionRecords.push(
            queryRunner.manager.create(Transaction, {
              userId: tx.userId,
              amount: tx.amount,
              endingBalance: newBalance,
            }),
          );
        }

        for (const balance of balanceMap.values()) {
          await queryRunner.manager.save(balance);
        }
        
        await queryRunner.manager.save(transactionRecords);

        await queryRunner.commitTransaction();

        if (spanId) await this.spanService.endSpan(spanId, 'success');
        return {
          success: true,
          message: 'Transactions processed successfully',
        };
      } catch (error) {
        await queryRunner.rollbackTransaction();
        throw error;
      } finally {
        await queryRunner.release();
      }
    } catch (error) {
      if (spanId)
        await this.spanService.endSpan(spanId, 'error', error.message);
      if (error instanceof HttpException) throw error;
      throw new HttpException(
        `Failed to process transactions: ${error.message}`,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getBalance(userId: string): Promise<Balance> {
    const balance = await this.balanceRepository.findOne({ where: { userId } });
    if (!balance) {
      return { userId, balance: 0 } as Balance;
    }
    return balance;
  }
}
