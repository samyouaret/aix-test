import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AiModule } from './ai/ai.module';
import { EvaluationModule } from './evaluation/evaluation.module';
import { InvoicesModule } from './invoices/invoices.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    InvoicesModule,
    AiModule,
    EvaluationModule,
  ],
})
export class AppModule {}
