import { NextResponse } from "next/server";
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