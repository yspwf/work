import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Span } from '../entities/span.entity';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class SpanService {
  constructor(
    @InjectRepository(Span)
    private spanRepository: Repository<Span>,
  ) {}

  
  async createSpan(
    name: string,
    parameters?: any,
    parentSpanId?: string,
  ): Promise<{ spanId: string; traceId: string }> {
    const traceId = uuidv4();
    const spanId = uuidv4();
    const startTime = new Date();

    const span = this.spanRepository.create({
      traceId,
      spanId,
      parentSpanId,
      name,
      startTime,
      parameters,
      status: 'running',
    });

    await this.spanRepository.save(span);
    return { spanId, traceId };
  }

 
  async endSpan(
    spanId: string,
    status: 'success' | 'error',
    errorMessage?: string,
  ): Promise<void> {
    await this.spanRepository.update(
      { spanId },
      {
        endTime: new Date(),
        status,
        errorMessage,
      },
    );
  }
}
