import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity({ name: 'transaction_tasks', schema: 'wallets' })
export class TransactionTask {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'taskId', unique: true })
  taskId: string;

  @Column()
  status: string; // pending, processing, success, failed

  @Column({ type: 'jsonb' })
  transactions: any[];

  @Column({ name: 'checkBalance' })
  checkBalance: boolean;

  @Column({ type: 'jsonb', nullable: true })
  result: any;

  @Column({ name: 'errorMessage', nullable: true })
  errorMessage: string;

  @CreateDateColumn({ name: 'createdAt' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updatedAt' })
  updatedAt: Date;
}
