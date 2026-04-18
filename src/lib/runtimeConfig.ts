export type AbWeights = {
  costAware: number;
  alwaysGpt4o: number;
  conservative: number;
};

export type RuntimeConfig = {
  rateLimitPerMinute: number;
  cacheTtlMs: number;
  abEnabled: boolean;
  abWeights: AbWeights;
  defaultMonthlyBudgetUsd: number;
  defaultMonthlyTokenLimit: number;
  pricingPer1mUsd: {
    GPT_4O: { input: number; output: number };
    LLAMA_3: { input: number; output: number };
    PHI_3_MINI: { input: number; output: number };
  };
};

declare global {
  var __optillmRuntimeConfig: RuntimeConfig | undefined;
}

const DEFAULTS: RuntimeConfig = {
  rateLimitPerMinute: 30,
  cacheTtlMs: 120_000,
  abEnabled: false,
  abWeights: { costAware: 70, alwaysGpt4o: 15, conservative: 15 },
  defaultMonthlyBudgetUsd: 5,
  defaultMonthlyTokenLimit: 200_000,
  pricingPer1mUsd: {
    GPT_4O: { input: 2.5, output: 10 },
    LLAMA_3: { input: 0.59, output: 0.79 },
    PHI_3_MINI: { input: 0.05, output: 0.08 },
  },
};

export function setRuntimeConfig(partial: Partial<RuntimeConfig>) {
  globalThis.__optillmRuntimeConfig = { ...DEFAULTS, ...(globalThis.__optillmRuntimeConfig ?? {}), ...partial };
}

export function getRuntimeConfig(): RuntimeConfig {
  return globalThis.__optillmRuntimeConfig ?? DEFAULTS;
}

