import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { ProviderError } from '../../invoices/domain/errors';
import { OpenAiCompatibleProvider } from './openai-compatible.provider';

const DEFAULT_MODEL = 'deepseek-v4-flash';
const DEFAULT_BASE_URL = 'https://api.deepseek.com';

/**
 * DeepSeek provider — the same OpenAI SDK against DeepSeek's OpenAI-compatible API.
 * DeepSeek exposes JSON mode (`json_object`) rather than native JSON-schema outputs, so the
 * schema is passed in the prompt and enforced by Zod validation downstream.
 */
export class DeepSeekProvider extends OpenAiCompatibleProvider {
  constructor(config: ConfigService) {
    const apiKey = config.get<string>('DEEPSEEK_API_KEY');
    if (!apiKey) {
      throw new ProviderError('DEEPSEEK_API_KEY is not configured', 'provider_config', false);
    }
    super({
      name: 'deepseek',
      model: config.get<string>('DEEPSEEK_MODEL') ?? DEFAULT_MODEL,
      client: new OpenAI({
        apiKey,
        baseURL: config.get<string>('DEEPSEEK_BASE_URL') ?? DEFAULT_BASE_URL,
      }),
      responseFormat: 'json_object',
    });
  }
}
