import { beforeEach } from "node:test";
import { askGateway } from "@/server/gateway";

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
/** 400 rather than 500, so the last model isn't retried with a wait. */
const broken = () => Response.json({ type: "error", error: { type: "invalid_request_error", message: "no" } }, { status: 400 });

/** Answers the first call with the first reply, and so on. */
function replies(...queue: (() => Response)[]) {
  seen = [];
  globalThis.fetch = async (url, init) => {
    seen.push({ url: String(url), headers: new Headers(init?.headers), body: JSON.parse(String(init?.body)) });
    const next = queue.shift();
    if (!next) throw new Error("Unexpected call");
    return next();
  };
}

const ask = (write?: (text: string) => void) =>
  askGateway("test", { user: "secret prompt", maxOutputTokens: 100, totalMs: 5_000 }, (text) => text || null, write);
const logs: string[] = [];

beforeEach(() => {
  Object.assign(process.env, {
    CLOUDFLARE_ACCOUNT_ID: "acct",
    CLOUDFLARE_AI_GATEWAY_TOKEN: "gateway-token",
    ANTHROPIC_API_KEY: "sk-provider-key",
    ANTHROPIC_BASE_URL: "https://elsewhere.example",
  });
  logs.length = 0;
  console.error = (...args: unknown[]) => void logs.push(args.map(String).join(" "));
});