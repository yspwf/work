import { ValueTransformer } from 'typeorm';
import Decimal from 'decimal.js';

export class numericTransformer implements ValueTransformer {
  to(value: string | number | Decimal): string {
    return new Decimal(value ?? 0).toFixed(2);
  }

  from(value: string | null): string {
    return value ?? '0.00';
  }
}
