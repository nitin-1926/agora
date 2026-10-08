import { createAnthropic } from "@ai-sdk/anthropic";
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

/** The shared Cloudflare gateway. It holds the provider keys; Agora only has a token to run requests. */
function gateway(feature: string) {
  const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_AI_GATEWAY_TOKEN: token } = process.env;
  if (!account || !token) throw new Error("CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_AI_GATEWAY_TOKEN must be set");
  return createAnthropic({
    baseURL: `https://api.cloudflare.com/client/v4/accounts/${account}/ai/v1`,
    authToken: token,
    headers: {
      "cf-aig-gateway-id": "personal",
      "cf-aig-metadata": JSON.stringify({ project: "agora", feature, environment: process.env.NODE_ENV ?? "development" }),
      "cf-aig-collect-log-payload": "false",
    },
  });
}

/**
 * Asks each model in turn until `read` accepts an answer, within `totalMs` for all of them together.
 * With `write`, text is shown as it arrives, so a model that fails after its first word ends the call:
 * a second one would continue somebody else's sentence.
 */
export async function askGateway<T>(
  feature: string,
  { totalMs, signal, ...options }: CallOptions & { totalMs: number },
  read: (text: string) => T | null,
  write?: (text: string) => void
): Promise<T> {
  const provider = gateway(feature);
  const deadline = AbortSignal.timeout(totalMs);
  const stop = signal ? AbortSignal.any([deadline, signal]) : deadline;
  let failure: unknown;
  for (const [i, id] of GATEWAY_MODELS.entries()) {
    const last = i === GATEWAY_MODELS.length - 1;
    let text = "";
    try {
      const cutOff = await streamModel(
        { model: provider(id), providerOptions: { anthropic: { effort: "low" } }, maxRetries: last ? 2 : 0 },
        { ...options, signal: stop },
        (chunk) => {
          text += chunk;
          write?.(chunk);
        }
      );
      if (cutOff) throw new Error("Cut off at the length limit");
      const answer = read(text);
      if (answer === null) throw new Error("Unusable answer");
      return answer;
    } catch (err) {
      failure = err;
      if (signal?.aborted) break;
      console.error(`AI gateway: ${id} failed on ${feature}: ${failureReason(err)}`);
      if (deadline.aborted || (write && text)) break;
    }
  }
  throw new Error(`AI gateway: ${feature} got no answer`, { cause: failureReason(failure) });
}
