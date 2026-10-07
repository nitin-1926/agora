import { streamText, type LanguageModel } from "ai";

/** The models behind Agora's own AI features, tried in this order until one answers. */
export const GATEWAY_MODELS = [
  "anthropic/claude-haiku-5.5",
  "google/gemini-3.5-flash-lite",
  "google/gemini-helium",
] as const;

/** An overloaded provider can hold a request open without a word. */
const SILENCE_MS = 15_000;

export type CallOptions = {
  system?: string;
  user: string;
  maxOutputTokens: number;
  signal?: AbortSignal;
};

export type ModelCall = {
  model: LanguageModel;
  providerOptions?: Parameters<typeof streamText>[0]["providerOptions"];
  maxRetries?: number;
};