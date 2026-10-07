import { APICallError, RetryError, streamText, type LanguageModel } from "ai";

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

/** Why a call failed, safe to log: the SDK's own error objects carry the whole prompt. */
export function failureReason(err: unknown): string {
  const cause = RetryError.isInstance(err) ? err.lastError : err;
  if (APICallError.isInstance(cause)) return `HTTP ${cause.statusCode ?? "error"}`;
  return (cause as { message?: string } | null)?.message ?? "unknown error";
}

/**
 * Streams text to `write` and throws if the provider fails, refuses, or goes silent.
 * Resolves to true when the answer hit the length limit and stops short.
 * Reads `fullStream` because the SDK's `textStream` drops provider errors silently.
 */
export async function streamModel(
  call: ModelCall,
  { system, user, maxOutputTokens, signal }: CallOptions,
  write: (text: string) => void,
  silenceMs = SILENCE_MS
): Promise<boolean> {
  const silence = new AbortController();
  let timer = setTimeout(() => silence.abort(), silenceMs);
  const result = streamText({
    ...call,
    system: system || undefined,
    messages: [{ role: "user", content: user }],
    maxOutputTokens,
    abortSignal: signal ? AbortSignal.any([silence.signal, signal]) : silence.signal,
    onError: () => {}, // reported by the caller
  });
  let empty = true;
  let ending = "none";
  try {
    for await (const part of result.fullStream) {
      if (part.type === "error") throw part.error;
      if (part.type === "abort") {
        throw new Error(silence.signal.aborted ? `No text for ${silenceMs / 1000}s` : "Cancelled or out of time");
      }
      if (part.type === "finish") ending = part.finishReason;
      if (part.type === "text-delta" && part.text) {
        clearTimeout(timer);
        timer = setTimeout(() => silence.abort(), silenceMs);
        empty = false;
        write(part.text);
      }
    }
  } finally {
    clearTimeout(timer);
  }
  if (ending !== "stop" && ending !== "length") throw new Error(`Ended without finishing (${ending})`);
  if (empty) throw new Error("Model returned no text");
  return ending === "length";
}