import { ExtractionPipeline } from '../../src/ai/extraction-pipeline';
import { FakeProvider } from '../../src/ai/provider/fake.provider';
import type { ExtractionRequest } from '../../src/ai/provider/provider';
import { ProviderError } from '../../src/domain/errors';
import { makeRawExtraction } from '../helpers/fixtures';

const validJson = JSON.stringify(makeRawExtraction());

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

  it('returns the raw extraction and prompt version on success', async () => {
    const provider = new FakeProvider(() => validJson);
    const result = await new ExtractionPipeline(provider).run('doc');
    expect(result.raw.supplier_name).toBe('Example Stationery Co.');
    expect(result.promptVersion).toBe('extraction-v1');
    expect(result.normalized.total).toBe('1842.3');
  });
});
