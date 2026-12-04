import OpenAI from 'openai';
import { ProviderError } from '../../invoices/domain/errors';
import {
  EXTRACTION_JSON_SCHEMA,
  EXTRACTION_SYSTEM_PROMPT,
  buildUserPrompt,
} from '../prompts/extraction';
import type { AiProvider, ExtractionRequest, ExtractionResponse, TokenUsage } from './provider';

/**
 * How to request structured output from an OpenAI-compatible endpoint:
 * - `json_schema`: native structured outputs (OpenAI). Schema is enforced by the API.
 * - `json_object`: JSON mode (DeepSeek and most gateways). The schema is supplied in the
 *   prompt and enforced by our own Zod validation (+ one correction attempt).
 */
export type ResponseFormatMode = 'json_schema' | 'json_object';

export interface OpenAiCompatibleOptions {
  name: string;
  model: string;
  client: OpenAI;
  responseFormat: ResponseFormatMode;
}

/**
 * Shared implementation for any OpenAI-SDK-compatible provider. Provider-specific SDK types
 * stop here; this class is the only place that talks to the OpenAI client.
 */
export class OpenAiCompatibleProvider implements AiProvider {
  readonly name: string;
  readonly model: string;

  constructor(private readonly options: OpenAiCompatibleOptions) {
    this.name = options.name;
    this.model = options.model;
  }

  async extract(request: ExtractionRequest): Promise<ExtractionResponse> {
    let completion: OpenAI.Chat.ChatCompletion;
    try {
      completion = await this.options.client.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: this.systemPrompt() },
          { role: 'user', content: buildUserPrompt(request.input, request.correction) },
        ],
        response_format: this.responseFormat(),
      });
    } catch (error) {
      throw mapOpenAiError(error);
    }

    const choice = completion.choices[0];
    const rawText = choice?.message?.content ?? '';
    let issue: ExtractionResponse['issue'];
    if (choice?.message?.refusal || choice?.finish_reason === 'content_filter') {
      issue = 'model_refusal';
    } else if (choice && choice.finish_reason !== 'stop') {
      issue = 'incomplete_response';
    }
    const usage: TokenUsage = {
      promptTokens: completion.usage?.prompt_tokens ?? 0,
      completionTokens: completion.usage?.completion_tokens ?? 0,
      totalTokens: completion.usage?.total_tokens ?? 0,
    };

    return { rawText, usage, model: completion.model ?? this.model, issue };
  }

  private systemPrompt(): string {
    if (this.options.responseFormat === 'json_schema') {
      return EXTRACTION_SYSTEM_PROMPT;
    }
    return `${EXTRACTION_SYSTEM_PROMPT}\n\nRespond with a single JSON object that conforms to this JSON Schema:\n${JSON.stringify(
      EXTRACTION_JSON_SCHEMA,
    )}`;
  }

  private responseFormat(): OpenAI.Chat.ChatCompletionCreateParams['response_format'] {
    if (this.options.responseFormat === 'json_schema') {
      return {
        type: 'json_schema',
        json_schema: { name: 'invoice_extraction', strict: true, schema: EXTRACTION_JSON_SCHEMA },
      };
    }
    return { type: 'json_object' };
  }
}

/**
 * Classify errors surfaced after the SDK finishes its request and retry handling.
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
