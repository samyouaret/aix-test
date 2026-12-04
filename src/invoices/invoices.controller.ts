import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import type { InvoiceResult } from '../domain/contract';
import { createInvoiceSchema, type CreateInvoiceInput } from './dto/create-invoice.dto';
import { ZodValidationPipe } from './dto/zod-validation.pipe';
import { InvoicesService, type ProcessInvoiceResponse } from './invoices.service';

@Controller('invoices')
export class InvoicesController {
  constructor(private readonly service: InvoicesService) {}

  @Post()
  create(
    @Body(new ZodValidationPipe(createInvoiceSchema)) body: CreateInvoiceInput,
  ): Promise<ProcessInvoiceResponse> {
    return this.service.process(body.text);
  }

  @Get(':id')
  get(@Param('id') id: string): Promise<InvoiceResult> {
    return this.service.getById(id);
  }
}
