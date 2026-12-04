import type { AiProvider, ExtractionRequest, ExtractionResponse } from './provider';

/**
 * Deterministic provider for tests and E2E runs. The `respond` callback returns the raw JSON
 * text the "model" would produce for a given request, so tests control extraction exactly —
 * including how a correction attempt behaves (check `request.correction`).
 */
export class FakeProvider implements AiProvider {
  readonly name = 'fake';
  readonly model: string;

  constructor(
    private readonly respond: (request: ExtractionRequest) => string,
    model = 'fake-model',
  ) {
    this.model = model;
  }

  async extract(request: ExtractionRequest): Promise<ExtractionResponse> {
    return {
      rawText: this.respond(request),
      usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
      model: this.model,
    };
  }
}

/** Convenience: build a JSON response string from a plain object. */
export function jsonResponse(value: unknown): string {
  return JSON.stringify(value);
}
