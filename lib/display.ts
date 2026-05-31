import type { Tone } from "@/components/ui/badge";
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

export const tagHref = (tag: string) => `/explore?tag=${encodeURIComponent(tag)}`;

// Fixed locale and time zone, so the server and the browser render the same text.
const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const full = new Intl.NumberFormat("en-US");

export const formatDate = (date: Date | string | null) => (date ? dateFormat.format(new Date(date)) : "");
export const formatCount = (n: number) => (n < 10_000 ? full.format(n) : compact.format(n));
export const plural = (n: number, word: string) => `${formatCount(n)} ${word}${n === 1 ? "" : "s"}`;

export function timeAgo(date: Date | string | null): string {
  if (!date) return "";
  const minutes = Math.floor((Date.now() - new Date(date).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  if (minutes < 43_200) return `${Math.floor(minutes / 1440)}d ago`;
  return formatDate(date);
}

export const scoreTone = (score: number): Tone => (score >= 80 ? "good" : score >= 60 ? "neutral" : "warn");

/** Markdown reduced to the words, for places that show a few plain lines. */
export const plainText = (markdown: string) =>
  markdown
    .replace(/```\w*|[*`#>|]+/g, " ")
    .replace(/^\s*[-+]\s+/gm, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
