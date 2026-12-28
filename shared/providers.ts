/** Whose models the playground can run, each with the visitor's own API key. */
export const PROVIDERS = {
  anthropic: { label: "Anthropic", keysUrl: "https://platform.claude.com/settings/keys" },
  google: { label: "Google", keysUrl: "https://aistudio.google.com/apikey" },
  openai: { label: "OpenAI", keysUrl: "https://platform.openai.com/api-keys" },
} as const;

export type ProviderId = keyof typeof PROVIDERS;

export const PROVIDER_IDS = Object.keys(PROVIDERS) as [ProviderId, ...ProviderId[]];
