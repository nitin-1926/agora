import { ApiError, toApiError } from "./queryClient";

/** Posts JSON and yields each server-sent event. Throws if the request itself is refused. */
export async function* postSSE<T>(url: string, body: unknown, signal: AbortSignal): AsyncGenerator<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  }).catch((err) => {
    if (signal.aborted) throw err;
    throw new ApiError(0, "Couldn't reach Agora. Check your connection and try again.");
  });
  if (!response.ok) throw await toApiError(response);
  yield* parseSSE<T>(response.body!);
}

export async function* parseSSE<T>(body: ReadableStream<Uint8Array>): AsyncGenerator<T> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      const events = buffer.split("\n\n");
      buffer = events.pop() ?? "";
      for (const event of events) {
        if (event.startsWith("data: ")) yield JSON.parse(event.slice(6)) as T;
      }
      if (done) return;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}
