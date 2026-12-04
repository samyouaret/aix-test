/** DI token for the active AI provider. */
export const AI_PROVIDER = Symbol('AI_PROVIDER');

export interface ExtractionRequest {
  /** The invoice document text to extract from. */
  input: string;
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface ExtractionResponse {
  /**
   * Raw model output (a JSON string). Untrusted: callers must parse and validate it with
   * `invoiceExtractionSchema` before use.
   */
  rawText: string;
  usage: TokenUsage;
  model: string;
}

/**
 * Provider-agnostic extraction interface. Provider SDK types never leak past this boundary.
 * Implementations throw `ProviderError` on transport/API failures; they do not parse JSON.
 */
export interface AiProvider {
  readonly name: string;
  readonly model: string;
  extract(request: ExtractionRequest): Promise<ExtractionResponse>;
}
