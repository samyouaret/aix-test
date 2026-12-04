import { ConfigService } from '@nestjs/config';
import { createProvider } from './provider.factory';

describe('createProvider', () => {
  it('defaults to OpenAI when AI_PROVIDER is unset', () => {
    const env = { ...process.env };
    delete env.AI_PROVIDER;
    delete env.OPENAI_MODEL;
    const isolatedEnv = jest.replaceProperty(process, 'env', env);

    try {
      const config = new ConfigService({ OPENAI_API_KEY: 'test-key' });
      expect(createProvider(config)).toMatchObject({ name: 'openai', model: 'gpt-4o-mini' });
    } finally {
      isolatedEnv.restore();
    }
  });

  it('uses DeepSeek and its configured model when selected', () => {
    const config = new ConfigService({
      AI_PROVIDER: 'deepseek',
      DEEPSEEK_API_KEY: 'test-key',
      DEEPSEEK_MODEL: 'test-deepseek-model',
    });

    expect(createProvider(config)).toMatchObject({
      name: 'deepseek',
      model: 'test-deepseek-model',
    });
  });
});
