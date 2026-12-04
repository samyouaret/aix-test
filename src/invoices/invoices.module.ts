import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { DatabaseService } from './db/database.service';
import { InvoiceRepository } from './db/repository';
import { InvoicesController } from './invoices.controller';
import { InvoicesService } from './invoices.service';

/**
 * Invoices module: HTTP API, orchestration, domain validation, persistence.
 */
@Module({
  imports: [AiModule],
  controllers: [InvoicesController],
  providers: [DatabaseService, InvoiceRepository, InvoicesService],
  exports: [DatabaseService, InvoiceRepository, InvoicesService],
})
export class InvoicesModule {}
