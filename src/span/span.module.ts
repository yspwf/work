import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Span } from '../entities/span.entity';
import { SpanService } from './span.service';

@Module({
  imports: [TypeOrmModule.forFeature([Span])],
  providers: [SpanService],
  exports: [SpanService],
})
export class SpanModule {}
