import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AI_PROVIDER } from './provider/provider';
import { createProvider } from './provider/provider.factory';

/**
 * AI module: provider interface, provider implementations, prompts, normalization.
 * The concrete provider (deepseek by default, or openai) is bound to the `AI_PROVIDER` token
 * so it can be swapped in tests.
 */
@Module({
  providers: [
    {
      provide: AI_PROVIDER,
      useFactory: (config: ConfigService) => createProvider(config),
      inject: [ConfigService],
    },
  ],
  exports: [AI_PROVIDER],
})
export class AiModule {}
