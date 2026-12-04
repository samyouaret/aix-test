import OpenAI from 'openai';
import { ProviderError } from '../invoices/domain/errors';
import { ExtractionPipeline } from './extraction-pipeline';
import { OpenAiCompatibleProvider } from './provider/openai-compatible.provider';
import { FakeProvider } from './provider/fake.provider';
import type { ExtractionRequest } from './provider/provider';
import { makeRawExtraction } from '../../test/helpers/fixtures';

const validJson = JSON.stringify(makeRawExtraction());
const usage = { promptTokens: 40, completionTokens: 10, totalTokens: 50 };

describe('ExtractionPipeline', () => {
  it('processes valid output in a single attempt', async () => {
    let calls = 0;
    const provider = new FakeProvider(() => {
      calls += 1;
      return validJson;
    });
    const result = await new ExtractionPipeline(provider).run('doc');
    expect(result.attempts).toBe(1);
    expect(calls).toBe(1);
    expect(result.normalized.currency).toBe('SAR');
  });

  it('makes one correction attempt when the first output is malformed', async () => {
    let calls = 0;
    const provider = new FakeProvider((request: ExtractionRequest) => {
      calls += 1;
      return request.correction ? validJson : 'not json';
    });
    const result = await new ExtractionPipeline(provider).run('doc');
    expect(result.attempts).toBe(2);
    expect(calls).toBe(2);
  });

  it('corrects an unparseable number once', async () => {
    const badNumber = JSON.stringify(makeRawExtraction({ total: '--5' }));
    let calls = 0;
    const provider = new FakeProvider((request: ExtractionRequest) => {
      calls += 1;
      return request.correction ? validJson : badNumber;
    });
    const result = await new ExtractionPipeline(provider).run('doc');
    expect(result.attempts).toBe(2);
    expect(calls).toBe(2);
  });

  it('throws when the correction attempt also fails', async () => {
    let calls = 0;
    const provider = new FakeProvider(() => {
      calls += 1;
      return 'not json';
    });
    await expect(new ExtractionPipeline(provider).run('doc')).rejects.toMatchObject({
      code: 'malformed_json',
    });
    expect(calls).toBe(2);
  });

  it('does not correct or retry provider transport errors', async () => {
    let calls = 0;
    const provider = new FakeProvider(() => {
      calls += 1;
      throw new ProviderError('down', 'provider_unavailable', true);
    });
    await expect(new ExtractionPipeline(provider).run('doc')).rejects.toBeInstanceOf(ProviderError);
    expect(calls).toBe(1);
  });

  it('rejects an empty response after one correction', async () => {
    const provider = new FakeProvider(() => '');
    await expect(new ExtractionPipeline(provider).run('doc')).rejects.toMatchObject({
      code: 'empty_response',
    });
  });

  it('keeps billed usage when the correction encounters a transport error', async () => {
    const first = { rawText: 'bad JSON', usage, model: 'fake-model' };
    const extract = jest
      .fn()
      .mockResolvedValueOnce(first)
      .mockRejectedValueOnce(new ProviderError('timed out', 'provider_timeout', true));
    const provider = { name: 'fake', model: first.model, extract };

    await expect(new ExtractionPipeline(provider).run('doc')).rejects.toMatchObject({
      category: 'provider',
      code: 'provider_timeout',
      attempts: 2,
      usage,
    });
  });

  it.each([
    ['length', null, 'incomplete_response'],
    ['stop', 'refused', 'model_refusal'],
    ['content_filter', null, 'model_refusal'],
  ])('classifies a %s response before using its content', async (reason, refusal, code) => {
    const fetch = jest.fn(async () =>
      Response.json({
        model: 'stub',
        choices: [{ finish_reason: reason, message: { content: validJson, refusal } }],
        usage: {
          prompt_tokens: usage.promptTokens,
          completion_tokens: usage.completionTokens,
          total_tokens: usage.totalTokens,
        },
      }),
    );
    const client = new OpenAI({ apiKey: 'stub', baseURL: 'https://example.test', fetch });
    const provider = new OpenAiCompatibleProvider({
      client,
      name: 'stub',
      model: 'stub',
      responseFormat: 'json_schema',
    });

    await expect(new ExtractionPipeline(provider).run('doc')).rejects.toMatchObject({
      category: 'extraction',
      code,
      attempts: 1,
      usage,
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('does not treat an unreadable stated tax amount as absent', async () => {
    const provider = new FakeProvider(() =>
      JSON.stringify(makeRawExtraction({ tax_amount: 'N/A' })),
    );
    await expect(new ExtractionPipeline(provider).run('doc')).rejects.toMatchObject({
      code: 'number_unparseable',
      attempts: 2,
    });
  });

  it('returns the raw extraction and prompt version on success', async () => {
    const provider = new FakeProvider(() => validJson);
    const result = await new ExtractionPipeline(provider).run('doc');
    expect(result.raw.supplier_name).toBe('Example Stationery Co.');
    expect(result.promptVersion).toBe('extraction-v3');
    expect(result.normalized.total).toBe('1842.3');
  });
});
