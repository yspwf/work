import {
  IsArray,
  ValidateNested,
  IsString,
  IsNumber,
  IsOptional,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';

export class TransactionItemDto {
  @IsString()
  userId: string;

  @IsNumber()
  amount: number;
}

export class ProcessTransactionsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TransactionItemDto)
  transactions: TransactionItemDto[];

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  checkBalance?: boolean = true;
}
