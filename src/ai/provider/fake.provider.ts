import type { AiProvider, ExtractionRequest, ExtractionResponse } from './provider';

/**
 * Deterministic provider for tests and E2E runs. The `respond` callback returns the raw JSON
 * text the "model" would produce for a given input, so tests control extraction exactly.
 */
export class FakeProvider implements AiProvider {
  readonly name = 'fake';
  readonly model: string;

  constructor(
    private readonly respond: (input: string) => string,
    model = 'fake-model',
  ) {
    this.model = model;
  }

  async extract(request: ExtractionRequest): Promise<ExtractionResponse> {
    return {
      rawText: this.respond(request.input),
      usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
      model: this.model,
    };
  }
}

/** Convenience: build a JSON response string from a plain object. */
export function jsonResponse(value: unknown): string {
  return JSON.stringify(value);
}
