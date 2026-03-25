import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
} from 'typeorm';

@Entity({ name: 'spans', schema: 'wallets' })
export class Span {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'traceId' })
  traceId: string;

  @Column({ name: 'spanId' })
  spanId: string;

  @Column({ name: 'parentSpanId', nullable: true })
  parentSpanId: string;

  @Column()
  name: string;

  @Column({ name: 'startTime', type: 'timestamp' })
  startTime: Date;

  @Column({ name: 'endTime', type: 'timestamp', nullable: true })
  endTime: Date;

  @Column({ type: 'varchar', length: 20, default: 'running' })
  status: string; // running, success, error

  @Column({ type: 'jsonb', nullable: true })
  parameters: any;

  @Column({ name: 'errorMessage', type: 'text', nullable: true })
  errorMessage: string;

  @CreateDateColumn({ name: 'createdAt' })
  createdAt: Date;
}
