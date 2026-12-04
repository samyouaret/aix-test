import { ConfigService } from '@nestjs/config';
import { ProviderError } from '../../invoices/domain/errors';
import { DeepSeekProvider } from './deepseek.provider';
import { OpenAiProvider } from './openai.provider';
import type { AiProvider } from './provider';

/**
 * Build the configured provider. `AI_PROVIDER` selects it (default: deepseek).
 * Used by the Nest module and by the evaluation CLI so both take the same path.
 */
export function createProvider(config: ConfigService): AiProvider {
  const kind = (config.get<string>('AI_PROVIDER') ?? 'deepseek').toLowerCase();
  switch (kind) {
    case 'deepseek':
      return new DeepSeekProvider(config);
    case 'openai':
      return new OpenAiProvider(config);
    default:
      throw new ProviderError(
        `Unknown AI_PROVIDER "${kind}" (expected "deepseek" or "openai")`,
        'provider_config',
        false,
      );
  }
}
