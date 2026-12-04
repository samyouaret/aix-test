import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OpenAiProvider } from './provider/openai.provider';
import { AI_PROVIDER } from './provider/provider';

/**
 * AI module: provider interface, provider implementation, prompts, normalization.
 * The concrete provider is bound to the `AI_PROVIDER` token so it can be swapped in tests.
 */
@Module({
  providers: [
    {
      provide: AI_PROVIDER,
      useFactory: (config: ConfigService) => new OpenAiProvider(config),
      inject: [ConfigService],
    },
  ],
  exports: [AI_PROVIDER],
})
export class AiModule {}
