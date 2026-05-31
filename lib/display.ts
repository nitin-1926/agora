import type { Author } from "@shared/types";

export const PROMPT_TYPES = {
  prompt: { label: "Prompt", plural: "Prompts", hint: "A reusable template for any chat model" },
  persona: { label: "Persona", plural: "Personas", hint: "A system prompt that gives an agent its role" },
  rules: { label: "Rules", plural: "Rules", hint: "Conventions for a coding agent, like AGENTS.md" },
} as const;

export type PromptType = keyof typeof PROMPT_TYPES;

export const typeLabel = (type: string) => PROMPT_TYPES[type as PromptType]?.label ?? "Prompt";

type Person = Partial<Author> | null | undefined;

export const displayName = (user: Person) =>
  [user?.firstName, user?.lastName].filter(Boolean).join(" ") || (user?.handle ? `@${user.handle}` : "Unnamed creator");

export const byline = (user: Person) => (user?.handle ? `@${user.handle}` : displayName(user));

export const initials = (user: Person) =>
  `${user?.firstName?.[0] ?? ""}${user?.lastName?.[0] ?? ""}`.toUpperCase() || user?.handle?.[0]?.toUpperCase() || "?";

export const profileHref = (user: Pick<Author, "id" | "handle">) => `/u/${user.handle ?? user.id}`;
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const full = new Intl.NumberFormat("en-US");
export const formatCount = (n: number) => (n < 10_000 ? full.format(n) : compact.format(n));