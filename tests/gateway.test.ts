type Seen = { url: string; headers: Headers; body: { model: string; output_config?: { effort: string } } };
let seen: Seen[] = [];

const sse = (events: { type: string }[]) =>
  new Response(events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(""), {
    headers: { "content-type": "text/event-stream" },
  });

/** An Anthropic Messages stream saying `text`. Without `stop`, the connection just ends. */
const says = (text: string, stop?: string) =>
  sse([
    { type: "message_start", message: { id: "m", model: "x", role: "assistant", content: [], usage: { input_tokens: 1, output_tokens: 0 } } },
    { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
    ...(text ? [{ type: "content_block_delta", index: 0, delta: { type: "text_delta", text } }] : []),
    { type: "content_block_stop", index: 0 },
    ...(stop ? [{ type: "message_delta", delta: { stop_reason: stop }, usage: { output_tokens: 1 } }, { type: "message_stop" }] : []),
  ] as { type: string }[]);