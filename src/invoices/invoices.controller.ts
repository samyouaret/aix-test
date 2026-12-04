import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiBadRequestResponse,
  ApiBody,
  ApiCreatedResponse,
  ApiInternalServerErrorResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import type { InvoiceResult } from '../domain/contract';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import {
  ErrorResponseDto,
  InvoiceResultDto,
  ProcessInvoiceResponseDto,
} from './dto/invoice-result.dto';
import { InvoicesService, type ProcessInvoiceResponse } from './invoices.service';

@ApiTags('Invoices')
@Controller('invoices')
export class InvoicesController {
  constructor(private readonly service: InvoicesService) {}

  @Post()
  @ApiOperation({ summary: 'Submit an invoice for extraction and validation' })
  @ApiBody({ type: CreateInvoiceDto })
  @ApiCreatedResponse({
    description: 'Invoice processed. Business rejections are returned here too.',
    type: ProcessInvoiceResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid request payload.', type: ErrorResponseDto })
  @ApiUnprocessableEntityResponse({
    description: 'Extraction failed (empty, malformed, or schema-mismatched output).',
    type: ErrorResponseDto,
  })
  @ApiBadGatewayResponse({ description: 'Provider failure.', type: ErrorResponseDto })
  @ApiInternalServerErrorResponse({ description: 'Persistence or unexpected failure.', type: ErrorResponseDto })
  create(@Body() body: CreateInvoiceDto): Promise<ProcessInvoiceResponse> {
    return this.service.process(body.text);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Retrieve a stored invoice by id' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ description: 'The stored invoice.', type: InvoiceResultDto })
  @ApiNotFoundResponse({ description: 'No invoice with this id.', type: ErrorResponseDto })
  get(@Param('id') id: string): Promise<InvoiceResult> {
    return this.service.getById(id);
  }
}
