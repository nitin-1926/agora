import { NextResponse } from "next/server";
import type { z } from "zod";
import { getOptionalUserId } from "@/lib/get-session";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

/** Thrown inside a handler to answer with a status and a message the user can read. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly extra: Record<string, unknown> = {}
  ) {
    super(message);
  }
}

/** Runs a handler: `HttpError` becomes its response, anything else is logged and answered with 500. */
export async function handle(failure: string, fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof HttpError) return json({ message: err.message, ...err.extra }, err.status);
    console.error(`${failure}:`, err);
    return json({ message: failure }, 500);
  }
}

/** `handle` for signed-in users only. */
export function authed(failure: string, fn: (userId: string) => Promise<Response>): Promise<Response> {
  return handle(failure, async () => {
    const userId = await getOptionalUserId();
    if (!userId) throw new HttpError(401, "Log in to continue");
    return fn(userId);
  });
}

/**
 * Parsed body, or null for an empty or malformed one, which every schema rejects as a 400.
 * Only accepts JSON: a form on another site can post text, but not this content type.
 */
export async function readJson(req: Request): Promise<unknown> {
  if (!req.headers.get("content-type")?.startsWith("application/json")) return null;
  try {
    return await req.json();
  } catch {
    return null;
  }
}

export function parseBody<S extends z.ZodTypeAny>(schema: S, body: unknown): z.output<S> {
  const parsed = schema.safeParse(body);
  if (parsed.success) return parsed.data;
  const issue = parsed.error.issues[0];
  const field = issue.path.join(".");
  throw new HttpError(400, field ? `${field}: ${issue.message}` : "Invalid request", {
    errors: parsed.error.flatten(),
  });
}

/** A positive id that fits the database's integer column. */
export function requireId(value: string): number {
  const id = /^\d{1,10}$/.test(value) ? Number(value) : 0;
  if (id < 1 || id > 2_147_483_647) throw new HttpError(400, "Invalid ID");
  return id;
}

export function parsePage(params: URLSearchParams, defaultLimit = 20) {
  const int = (name: string, fallback: number) => {
    const n = Number.parseInt(params.get(name) ?? "", 10);
    return Number.isFinite(n) ? n : fallback;
  };
  return {
    limit: Math.min(Math.max(int("limit", defaultLimit), 1), 50),
    offset: Math.min(Math.max(int("offset", 0), 0), 100_000),
  };
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
}

/** Serves an image stored as a `data:` URL. Anything that isn't a plain raster image is a 404. */
export function dataUrlImage(dataUrl: string | null | undefined, visibility: "public" | "private") {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl ?? "");
  if (!match) throw new HttpError(404, "Not found");
  return new Response(new Uint8Array(Buffer.from(match[2], "base64")), {
    headers: {
      "Content-Type": match[1],
      "Cache-Control": `${visibility}, max-age=86400`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/**
 * Streams server-sent events. If the reader goes away, `write` becomes a no-op and
 * `signal` aborts, so `setup` can stop paid work and still save what it has.
 */
export function sseStream(
  setup: (write: (event: unknown) => void, signal: AbortSignal) => Promise<void>
): Response {
  const encoder = new TextEncoder();
  const gone = new AbortController();
  const stream = new ReadableStream({
    async start(controller) {
      const write = (event: unknown) => {
        if (!gone.signal.aborted) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        }
      };
      try {
        await setup(write, gone.signal);
      } catch (err) {
        console.error("Stream failed:", err);
        write({ error: "Something went wrong. Try again in a moment." });
      }
      if (!gone.signal.aborted) controller.close();
    },
    cancel() {
      gone.abort();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
