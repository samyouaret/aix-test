import type { TokenUsage } from '../ai/provider/provider';

export interface ModelPrice {
  inputPerMillion: number;
  outputPerMillion: number;
  /** True when the figure is an estimate that should be verified/overridden. */
  approximate: boolean;
}

/**
 * USD per 1M tokens. Pricing changes; override with EVAL_INPUT_PRICE_PER_1M and
 * EVAL_OUTPUT_PRICE_PER_1M for exact figures. The DeepSeek entry is approximate.
 */
const DEFAULT_PRICES: Record<string, ModelPrice> = {
  'gpt-4o-mini': { inputPerMillion: 0.15, outputPerMillion: 0.6, approximate: false },
  'gpt-6-luna': { inputPerMillion: 0.1, outputPerMillion: 0.5, approximate: false },
  'deepseek-v4-flash': { inputPerMillion: 0.27, outputPerMillion: 1.1, approximate: true },
};

export function resolvePrice(
  model: string,
  env: NodeJS.ProcessEnv = process.env,
): ModelPrice | null {
  const input = env.EVAL_INPUT_PRICE_PER_1M;
  const output = env.EVAL_OUTPUT_PRICE_PER_1M;
  if (input && output) {
    const inputPerMillion = Number(input);
    const outputPerMillion = Number(output);
    if (Number.isFinite(inputPerMillion) && Number.isFinite(outputPerMillion)) {
      return { inputPerMillion, outputPerMillion, approximate: false };
    }
  }
  return DEFAULT_PRICES[model] ?? null;
}

export function estimateCost(usage: TokenUsage, price: ModelPrice | null): number | null {
  if (!price) return null;
  return (
    (usage.promptTokens / 1_000_000) * price.inputPerMillion +
    (usage.completionTokens / 1_000_000) * price.outputPerMillion
  );
}
