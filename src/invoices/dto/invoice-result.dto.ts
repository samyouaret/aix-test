import { ApiProperty } from '@nestjs/swagger';
import {
  INVOICE_OUTCOMES,
  REJECTION_CAUSES,
  type InvoiceOutcome,
  type RejectionCause,
} from '../../domain/contract';

export class LineItemDto {
  @ApiProperty({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Canonical decimal string.' })
  quantity!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Canonical decimal string.' })
  unitPrice!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Canonical decimal string.' })
  amount!: string | null;
}

export class InvoiceResultDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: INVOICE_OUTCOMES })
  status!: InvoiceOutcome;

  @ApiProperty({ type: String, nullable: true })
  rejectionReason!: string | null;

  @ApiProperty({ enum: REJECTION_CAUSES, nullable: true })
  rejectionCause!: RejectionCause | null;

  @ApiProperty({ type: String, nullable: true })
  failureCode!: string | null;

  @ApiProperty({ type: String, nullable: true })
  supplierName!: string | null;

  @ApiProperty({ type: String, nullable: true })
  invoiceNumber!: string | null;

  @ApiProperty({ format: 'date', nullable: true })
  invoiceDate!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'ISO 4217 code.' })
  currency!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Decimal string.' })
  total!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Decimal string.' })
  taxAmount!: string | null;

  @ApiProperty({ type: [LineItemDto] })
  lineItems!: LineItemDto[];

  @ApiProperty()
  model!: string;

  @ApiProperty()
  promptVersion!: string;

  @ApiProperty({ description: 'SHA-256 hex of the original input.' })
  inputHash!: string;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;
}

export class ProcessInvoiceResponseDto {
  @ApiProperty({ description: 'True when an existing completed result was returned.' })
  idempotent!: boolean;

  @ApiProperty({ type: InvoiceResultDto })
  invoice!: InvoiceResultDto;
}

export class ErrorBodyDto {
  @ApiProperty({ enum: ['request', 'provider', 'extraction', 'persistence', 'internal'] })
  category!: string;

  @ApiProperty({ description: 'Machine-readable error code.' })
  code!: string;

  @ApiProperty()
  message!: string;

  @ApiProperty({ required: false, description: 'Present for provider errors.' })
  retryable?: boolean;
}

export class ErrorResponseDto {
  @ApiProperty({ type: ErrorBodyDto })
  error!: ErrorBodyDto;
}
