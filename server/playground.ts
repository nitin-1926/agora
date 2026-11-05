import type { ProviderId } from "@shared/providers";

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