import type { ModelUsed } from "@/lib/router";
import { getRuntimeConfig } from "@/lib/runtimeConfig";

export type CostBreakdown = {
  tokens: number;
  inputTokens: number;
  outputTokens: number;
  gpt4oCostUsd: number;
  selectedModelCostUsd: number;
  savingsUsd: number;
  savingsPercent: number;
};

export type PriceRow = {
  inputUsdPer1k: number;
  outputUsdPer1k: number;
};

// Live pricing snapshot (USD per 1K tokens) based on provider pricing pages.
const PRICE_TABLE_V1: Record<ModelUsed, PriceRow> = {
  PHI_3_MINI: { inputUsdPer1k: 0.00005, outputUsdPer1k: 0.00008 },
  LLAMA_3: { inputUsdPer1k: 0.00059, outputUsdPer1k: 0.00079 },
  GPT_4O: { inputUsdPer1k: 0.005, outputUsdPer1k: 0.015 },
};

function splitTokens(totalTokens: number) {
  const safeTotal = Math.max(0, Math.floor(totalTokens));
  const inputTokens = Math.floor(safeTotal * 0.65);
  const outputTokens = safeTotal - inputTokens;
  return { inputTokens, outputTokens };
}

export function estimateCostUsd(model: ModelUsed, tokens: number) {
  const { inputTokens, outputTokens } = splitTokens(tokens);
  const runtime = getRuntimeConfig();
  const runtimeRowPer1m = runtime.pricingPer1mUsd?.[model];
  const row = runtimeRowPer1m
    ? {
        inputUsdPer1k: runtimeRowPer1m.input / 1000,
        outputUsdPer1k: runtimeRowPer1m.output / 1000,
      }
    : PRICE_TABLE_V1[model];
  return ((row.inputUsdPer1k * inputTokens) + (row.outputUsdPer1k * outputTokens)) / 1000;
}

export function estimateCostUsdDetailed(model: ModelUsed, inputTokens: number, outputTokens: number) {
  const safeInput = Math.max(0, Math.floor(inputTokens));
  const safeOutput = Math.max(0, Math.floor(outputTokens));
  const runtime = getRuntimeConfig();
  const runtimeRowPer1m = runtime.pricingPer1mUsd?.[model];
  const row = runtimeRowPer1m
    ? {
        inputUsdPer1k: runtimeRowPer1m.input / 1000,
        outputUsdPer1k: runtimeRowPer1m.output / 1000,
      }
    : PRICE_TABLE_V1[model];
  return ((row.inputUsdPer1k * safeInput) + (row.outputUsdPer1k * safeOutput)) / 1000;
}

export function getPriceTable() {
  return PRICE_TABLE_V1;
}

export function calculateSavings(model: ModelUsed, tokens: number): CostBreakdown {
  const safeTokens = Math.max(0, Math.floor(tokens));
  const { inputTokens, outputTokens } = splitTokens(safeTokens);
  const gpt4oCostUsd = estimateCostUsd("GPT_4O", tokens);
  const selectedModelCostUsd = estimateCostUsd(model, tokens);
  const savingsUsd = Math.max(0, gpt4oCostUsd - selectedModelCostUsd);
  const savingsPercent = gpt4oCostUsd > 0 ? (savingsUsd / gpt4oCostUsd) * 100 : 0;

  return {
    tokens: safeTokens,
    inputTokens,
    outputTokens,
    gpt4oCostUsd,
    selectedModelCostUsd,
    savingsUsd,
    savingsPercent,
  };
}

export function formatUsd(amount: number) {
  const currency = (process.env.NEXT_PUBLIC_CURRENCY ?? "USD").toUpperCase();
  const usdToInr = Number(process.env.NEXT_PUBLIC_USD_TO_INR ?? 83);

  if (currency === "INR") {
    const inr = amount * (Number.isFinite(usdToInr) ? usdToInr : 83);
    // For tiny values, show more precision so it doesn't look like ₹0.00 everywhere.
    return inr < 1 ? `₹${inr.toFixed(4)}` : `₹${inr.toFixed(2)}`;
  }

  return amount < 0.01 ? `$${amount.toFixed(4)}` : `$${amount.toFixed(2)}`;
}

