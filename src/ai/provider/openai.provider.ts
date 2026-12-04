import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { ProviderError } from '../../invoices/domain/errors';
import { OpenAiCompatibleProvider } from './openai-compatible.provider';

const DEFAULT_MODEL = 'gpt-4o-mini';
const DEFAULT_BASE_URL = 'https://api.openai.com/v1';

/** OpenAI provider: native JSON-schema structured output. */
export class OpenAiProvider extends OpenAiCompatibleProvider {
  constructor(config: ConfigService) {
    const apiKey = config.get<string>('OPENAI_API_KEY');
    if (!apiKey) {
      throw new ProviderError('OPENAI_API_KEY is not configured', 'provider_config', false);
    }
    super({
      name: 'openai',
      model: config.get<string>('OPENAI_MODEL') ?? DEFAULT_MODEL,
      client: new OpenAI({
        apiKey,
        baseURL: config.get<string>('OPENAI_BASE_URL') ?? DEFAULT_BASE_URL,
      }),
      responseFormat: 'json_schema',
    });
  }
}
