import { z } from "zod";

/** Pulls the JSON out of a reply that may wrap it in prose or a code fence. Null if it doesn't fit. */
export function parseJsonReply<S extends z.ZodTypeAny>(schema: S, raw: string): z.output<S> | null {
  const match = raw.match(/[[{][\s\S]*[\]}]/);
  if (!match) return null;
  try {
    return schema.safeParse(JSON.parse(match[0])).data ?? null;
  } catch {
    return null;
  }
}