import OpenAI from "openai";
import type { ModelUsed } from "@/lib/router";
import { estimateTokensFromText } from "@/lib/tokenEstimator";

export type AiResult = {
  text: string;
  tokens: number;
  provider: "openai" | "openai-compatible" | "mock";
  rawModel: string;
  fallbackReason: string | null;
};

type ProviderState = {
  failures: number;
  openUntil: number;
};

const providerStates = new Map<ModelUsed, ProviderState>();
const CIRCUIT_BREAKER_FAILURE_THRESHOLD = 3;
const CIRCUIT_BREAKER_OPEN_MS = 45_000;

function getClientFor(modelUsed: ModelUsed) {
  if (modelUsed === "GPT_4O") {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) return null;
    return {
      client: new OpenAI({ apiKey }),
      model: "gpt-4o",
      provider: "openai" as const,
    };
  }

  if (modelUsed === "LLAMA_3") {
    const apiKey = process.env.LLAMA3_API_KEY;
    const baseURL = process.env.LLAMA3_BASE_URL;
    const model = process.env.LLAMA3_MODEL || "llama-3.3-70b-versatile";
    if (!apiKey || !baseURL) return null;
    return {
      client: new OpenAI({ apiKey, baseURL }),
      model,
      provider: "openai-compatible" as const,
    };
  }

  const apiKey = process.env.PHI3_API_KEY;
  const baseURL = process.env.PHI3_BASE_URL;
  const model = process.env.PHI3_MODEL || "llama-3.1-8b-instant";
  if (!apiKey || !baseURL) return null;
  return {
    client: new OpenAI({ apiKey, baseURL }),
    model,
    provider: "openai-compatible" as const,
  };
}

function getFallbackOrder(primary: ModelUsed): ModelUsed[] {
  const all: ModelUsed[] = ["GPT_4O", "LLAMA_3", "PHI_3_MINI"];
  return [primary, ...all.filter((m) => m !== primary)];
}

function shouldTryFallback(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const maybeErr = err as { status?: number; code?: string; type?: string };
  if (maybeErr.status === 401 || maybeErr.status === 402 || maybeErr.status === 429) return true;
  if (maybeErr.code === "insufficient_quota" || maybeErr.code === "invalid_api_key") return true;
  if (maybeErr.code === "model_decommissioned") return true;
  if (maybeErr.type === "insufficient_quota") return true;
  return false;
}

function describeFallbackError(err: unknown): string {
  if (!err || typeof err !== "object") return "provider_error";
  const maybeErr = err as { status?: number; code?: string; type?: string };
  return maybeErr.code || maybeErr.type || (maybeErr.status ? `http_${maybeErr.status}` : "provider_error");
}

function isCircuitOpen(model: ModelUsed) {
  const s = providerStates.get(model);
  return Boolean(s && s.openUntil > Date.now());
}

function markProviderSuccess(model: ModelUsed) {
  providerStates.set(model, { failures: 0, openUntil: 0 });
}

function markProviderFailure(model: ModelUsed) {
  const previous = providerStates.get(model) ?? { failures: 0, openUntil: 0 };
  const failures = previous.failures + 1;
  const openUntil =
    failures >= CIRCUIT_BREAKER_FAILURE_THRESHOLD ? Date.now() + CIRCUIT_BREAKER_OPEN_MS : 0;
  providerStates.set(model, { failures, openUntil });
}

export function getProviderHealthSnapshot() {
  const at = Date.now();
  const models: ModelUsed[] = ["GPT_4O", "LLAMA_3", "PHI_3_MINI"];
  return models.map((model) => {
    const state = providerStates.get(model) ?? { failures: 0, openUntil: 0 };
    return {
      model,
      failures: state.failures,
      circuitOpen: state.openUntil > at,
      retryAt: state.openUntil || null,
      configured: Boolean(getClientFor(model)),
    };
  });
}

export async function generateRoutedCompletion(modelUsed: ModelUsed, promptText: string): Promise<AiResult> {
  const prompt = (promptText ?? "").trim();
  const orderedModels = getFallbackOrder(modelUsed);
  const fallbackReasons: string[] = [];

  for (const currentModel of orderedModels) {
    if (isCircuitOpen(currentModel)) {
      fallbackReasons.push(`${currentModel}:circuit_open`);
      continue;
    }

    const config = getClientFor(currentModel);
    if (!config) continue;

    try {
      const completion = await config.client.chat.completions.create({
        model: config.model,
        messages: [
          {
            role: "system",
            content:
              "You are OptiLLM, a cost-aware router demo. Be concise, helpful, and return a direct answer without extra disclaimers.",
          },
          { role: "user", content: prompt },
        ],
        temperature: 0.2,
      });

      const text = completion.choices?.[0]?.message?.content?.trim() || "";
      const tokens =
        completion.usage?.total_tokens ??
        estimateTokensFromText(prompt) + estimateTokensFromText(text);
      markProviderSuccess(currentModel);

      return {
        text,
        tokens,
        provider: config.provider,
        rawModel: config.model,
        fallbackReason: fallbackReasons.length ? fallbackReasons.join(" -> ") : null,
      };
    } catch (err) {
      if (!shouldTryFallback(err)) {
        throw err;
      }
      markProviderFailure(currentModel);
      fallbackReasons.push(`${currentModel}:${describeFallbackError(err)}`);
      // Try the next configured model if this provider is out of quota/rate-limited.
    }
  }

  const mock = `Mock response (providers unavailable, out of quota, invalid, or not configured) for ${modelUsed}.\n\nPrompt:\n${prompt.slice(
    0,
    400,
  )}${prompt.length > 400 ? "…" : ""}\n\nTip: verify OPENAI billing and use active model IDs for LLAMA3_* / PHI3_* in .env.`;
  return {
    text: mock,
    tokens: estimateTokensFromText(prompt) + estimateTokensFromText(mock),
    provider: "mock",
    rawModel: "mock",
    fallbackReason: fallbackReasons.length ? fallbackReasons.join(" -> ") : "all_providers_unavailable",
  };
}

