import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { AiModule } from './ai/ai.module';
import { AppExceptionFilter } from './common/errors/app-exception.filter';
import { EvaluationModule } from './evaluation/evaluation.module';
import { InvoicesModule } from './invoices/invoices.module';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), InvoicesModule, AiModule, EvaluationModule],
  providers: [{ provide: APP_FILTER, useClass: AppExceptionFilter }],
})
export class AppModule {}
