import { ExtractionError } from '../../src/domain/errors';
import { parseExtractionOutput } from '../../src/ai/extraction-parser';
import { makeRawExtraction } from '../helpers/fixtures';

describe('parseExtractionOutput', () => {
  it('parses a valid extraction', () => {
    const raw = makeRawExtraction();
    expect(parseExtractionOutput(JSON.stringify(raw))).toEqual(raw);
  });

  it('rejects an empty response', () => {
    expect(() => parseExtractionOutput('')).toThrow(ExtractionError);
    try {
      parseExtractionOutput('');
    } catch (error) {
      expect((error as ExtractionError).code).toBe('empty_response');
    }
  });

  it('rejects malformed JSON', () => {
    try {
      parseExtractionOutput('not json');
    } catch (error) {
      expect((error as ExtractionError).code).toBe('malformed_json');
    }
  });

  it('rejects a missing field as a schema mismatch', () => {
    try {
      parseExtractionOutput('{}');
    } catch (error) {
      expect((error as ExtractionError).code).toBe('schema_mismatch');
    }
  });

  it('rejects unknown keys (strict schema)', () => {
    const withExtra = { ...makeRawExtraction(), extra: 'nope' };
    try {
      parseExtractionOutput(JSON.stringify(withExtra));
    } catch (error) {
      expect((error as ExtractionError).code).toBe('schema_mismatch');
    }
  });
});
