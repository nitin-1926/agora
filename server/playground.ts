import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import type { ProviderId } from "@shared/providers";
import type { ModelInfo } from "@shared/types";
import { streamModel, type CallOptions, type ModelCall } from "./gateway";

/**
 * Models people can run prompts on with their own key, by provider model id.
 * Checked against the providers' model pages on 2026-12-28. Low effort: runs are short and the reader is waiting.
 */
const MODELS = {
  "claude-haiku-5-5": { label: "Claude Haiku 5.5", provider: "anthropic", effort: "low" },
  "claude-sonnet-5-6": { label: "Claude Sonnet 5.6", provider: "anthropic", effort: "low" },
  "claude-opus-5-6": { label: "Claude Opus 5.6", provider: "anthropic", effort: "low" },
  "gemini-3.5-flash-lite": { label: "Gemini 3.5 Flash-Lite", provider: "google", effort: "minimal" },
  "gemini-3.8-flash": { label: "Gemini 3.8 Flash", provider: "google", effort: "low" },
  "gpt-6-luna": { label: "GPT-6 Luna", provider: "openai", effort: "none" },
  "gpt-6.1-terra": { label: "GPT-6.1 Terra", provider: "openai", effort: "low" },
  "gpt-6.2-sol": { label: "GPT-6.2 Sol", provider: "openai", effort: "low" },
} as const satisfies Record<string, { label: string; provider: ProviderId; effort: string }>;

export type ModelKey = keyof typeof MODELS;

export const isModelKey = (key: string): key is ModelKey => Object.hasOwn(MODELS, key);

export const modelInfo = (key: ModelKey): ModelInfo => ({
  key,
  label: MODELS[key].label,
  provider: MODELS[key].provider,
});

export const allModels = () => (Object.keys(MODELS) as ModelKey[]).map(modelInfo);

const FIRST_WORD_MS = 30_000;
const TOTAL_MS = 120_000;

/** Addresses are fixed here so no environment variable can send someone's key elsewhere. */
export function modelWithKey(key: ModelKey, apiKey: string): ModelCall {
  const { provider, effort } = MODELS[key];
  switch (provider) {
    case "anthropic":
      return {
        model: createAnthropic({ apiKey, baseURL: "https://api.anthropic.com/v1" })(key),
        providerOptions: { anthropic: { effort } },
      };
    case "google":
      return {
        model: createGoogleGenerativeAI({ apiKey, baseURL: "https://generativelanguage.googleapis.com/v1beta" })(key),
        providerOptions: { google: { thinkingConfig: { thinkingLevel: effort } } },
      };
    case "openai":
      return {
        model: createOpenAI({ apiKey, baseURL: "https://api.openai.com/v1" })(key),
        // forceReasoning: this SDK version doesn't recognise these ids as reasoning models.
        providerOptions: { openai: { reasoningEffort: effort, forceReasoning: true } },
      };
  }
}

/** Runs the model the visitor picked. No stand-in from another provider: that would mislabel the result. */
export function streamRun(key: ModelKey, apiKey: string, options: CallOptions, write: (text: string) => void) {
  const deadline = AbortSignal.timeout(TOTAL_MS);
  const signal = options.signal ? AbortSignal.any([deadline, options.signal]) : deadline;
  return streamModel(modelWithKey(key, apiKey), { ...options, signal }, write, FIRST_WORD_MS);
}

const KEY_CHECKS: Record<ProviderId, (key: string) => [url: string, headers: Record<string, string>]> = {
  anthropic: (key) => ["https://api.anthropic.com/v1/models", { "x-api-key": key, "anthropic-version": "2023-06-01" }],
  google: (key) => ["https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", { "x-goog-api-key": key }],
  openai: (key) => ["https://api.openai.com/v1/models", { Authorization: `Bearer ${key}` }],
};

/** False only when the provider clearly refuses the key. An outage, or a key with narrow rights, passes. */
export async function keyIsAccepted(provider: ProviderId, key: string): Promise<boolean> {
  const [url, headers] = KEY_CHECKS[provider](key);
  try {
    const { status } = await fetch(url, { headers, signal: AbortSignal.timeout(10_000), cache: "no-store" });
    return !(status === 401 || (provider === "google" && (status === 400 || status === 403)));
  } catch {
    return true;
  }
}
