import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { ProviderError } from '../../domain/errors';
import {
  EXTRACTION_JSON_SCHEMA,
  EXTRACTION_SYSTEM_PROMPT,
  buildUserPrompt,
} from '../prompts/extraction';
import type { AiProvider, ExtractionRequest, ExtractionResponse, TokenUsage } from './provider';

const DEFAULT_MODEL = 'gpt-4o-mini';

/**
 * OpenAI implementation. Isolates the SDK types: this class is the only place that knows
 * about the OpenAI client. Returns raw JSON text; parsing/validation happen upstream.
 */
export class OpenAiProvider implements AiProvider {
  readonly name = 'openai';
  readonly model: string;
  private readonly client: OpenAI;

  constructor(config: ConfigService) {
    const apiKey = config.get<string>('OPENAI_API_KEY');
    if (!apiKey) {
      throw new ProviderError('OPENAI_API_KEY is not configured', 'provider_config', false);
    }
    this.model = config.get<string>('OPENAI_MODEL') ?? DEFAULT_MODEL;
    this.client = new OpenAI({ apiKey });
  }

  async extract(request: ExtractionRequest): Promise<ExtractionResponse> {
    let completion: OpenAI.Chat.ChatCompletion;
    try {
      completion = await this.client.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: EXTRACTION_SYSTEM_PROMPT },
          { role: 'user', content: buildUserPrompt(request.input, request.correction) },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'invoice_extraction',
            strict: true,
            schema: EXTRACTION_JSON_SCHEMA,
          },
        },
      });
    } catch (error) {
      throw mapOpenAiError(error);
    }

    const rawText = completion.choices[0]?.message?.content ?? '';
    const usage: TokenUsage = {
      promptTokens: completion.usage?.prompt_tokens ?? 0,
      completionTokens: completion.usage?.completion_tokens ?? 0,
      totalTokens: completion.usage?.total_tokens ?? 0,
    };

    return { rawText, usage, model: completion.model ?? this.model };
  }
}

/**
 * Map an OpenAI SDK error to a classified ProviderError. Retry is not implemented yet, but the
 * `retryable` flag records whether the failure is transient for future handling.
 */
export function mapOpenAiError(error: unknown): ProviderError {
  if (error instanceof ProviderError) return error;

  if (error instanceof OpenAI.APIConnectionTimeoutError) {
    return new ProviderError(error.message, 'provider_timeout', true);
  }
  if (error instanceof OpenAI.APIConnectionError) {
    return new ProviderError(error.message, 'provider_network', true);
  }
  if (error instanceof OpenAI.APIError) {
    const status = error.status;
    if (status === 401 || status === 403) {
      return new ProviderError(error.message, 'provider_auth', false);
    }
    if (status === 429) {
      return new ProviderError(error.message, 'provider_rate_limit', true);
    }
    if (typeof status === 'number' && status >= 500) {
      return new ProviderError(error.message, 'provider_unavailable', true);
    }
    return new ProviderError(error.message, 'provider_error', false);
  }

  const message = error instanceof Error ? error.message : String(error);
  return new ProviderError(message, 'provider_error', false);
}
