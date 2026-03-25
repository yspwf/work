import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bull';
import { ConfigModule, ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { Balance } from '../entities/balance-account.entity';
import { Transaction } from '../entities/balance-transaction.entity';
import { TransactionTask } from '../entities/transaction-task.entity';
import { BalanceService } from './balance.service';
import { BalanceController } from './balance.controller';
import { TransactionProcessor } from '../processors/transaction.processor';
import { SpanModule } from '../span/span.module';
import { RedisLockService } from '../redis.server';

@Module({
  imports: [
    ConfigModule,
    TypeOrmModule.forFeature([Balance, Transaction, TransactionTask]),
    BullModule.registerQueue({
      name: 'transactions',
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 1000 },
        removeOnComplete: true,
        removeOnFail: false,
      },
      settings: { lockDuration: 30000, stalledInterval: 30000 },
    }),
    SpanModule,
  ],
  controllers: [BalanceController],
  providers: [
    BalanceService,
    TransactionProcessor,
    RedisLockService,
    {
      provide: 'REDIS_CLIENT',
      useFactory: (configService: ConfigService) => {
        return new Redis({
          host: configService.get('REDIS_HOST', 'localhost'),
          port: configService.get('REDIS_PORT', 6379),
          password: configService.get('REDIS_PASSWORD', ''),
          db: configService.get('REDIS_DB', 0),
        });
      },
      inject: [ConfigService],
    },
  ],
  exports: [BalanceService],
})
export class BalanceModule {}
