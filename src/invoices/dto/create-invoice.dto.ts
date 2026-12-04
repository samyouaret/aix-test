import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

export const MAX_INPUT_CHARS = 20000;

const INVOICE_EXAMPLE = `Example Stationery Co.
TAX INVOICE

Invoice No: INV-2026-0142
Invoice Date: 2026-10-05
Bill To: Demo Client Ltd
Currency: SAR

Description | Qty | Unit Price | Amount
A4 copy paper, box of 5 reams | 12 | 89.00 | 1,068.00
Blue ballpoint pens, pack of 50 | 4 | 37.50 | 150.00
Desk organiser | 6 | 64.00 | 384.00

Subtotal 1,602.00
VAT 15% 240.30
TOTAL DUE 1,842.30

Payment terms: 30 days.`;

export class CreateInvoiceDto {
  @ApiProperty({
    description: 'Plain-text invoice content.',
    minLength: 1,
    maxLength: MAX_INPUT_CHARS,
    example: INVOICE_EXAMPLE,
  })
  @IsString()
  @Length(1, MAX_INPUT_CHARS)
  text!: string;
}
