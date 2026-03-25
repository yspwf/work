import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
} from 'typeorm';

@Entity({ name: 'transactions', schema: 'wallets' })
export class Transaction {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'userId' })
  userId: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amount: number;

  @Column({ name: 'endingBalance', type: 'decimal', precision: 10, scale: 2 })
  endingBalance: number;

  @CreateDateColumn({ name: 'createdAt' })
  createdAt: Date;
}
