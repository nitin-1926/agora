import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { sharePool } from "@shared/economy";
import { GATEWAY_MODELS, askGateway, streamModel } from "@/server/gateway";
import { modelWithKey } from "@/server/playground";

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

test("a gateway call carries the gateway's headers and no provider key", async () => {
  replies(() => says("hi", "end_turn"));
  assert.equal(await ask(), "hi");
  const [{ url, headers, body }] = seen;
  assert.equal(url, "https://api.cloudflare.com/client/v4/accounts/acct/ai/v1/messages");
  assert.equal(headers.get("authorization"), "Bearer gateway-token");
  assert.equal(headers.get("cf-aig-gateway-id"), "personal");
  assert.equal(headers.get("cf-aig-collect-log-payload"), "false");
  const metadata = JSON.parse(headers.get("cf-aig-metadata")!);
  assert.equal(metadata.project, "agora");
  assert.equal(metadata.feature, "test");
  assert.equal(headers.get("x-api-key"), null);
  assert.ok(!JSON.stringify([...headers]).includes("sk-provider-key"));
  assert.equal(body.model, GATEWAY_MODELS[0]);
  assert.equal(body.output_config?.effort, "low");
});

test("one failure moves to the second model, two to the third", async () => {
  replies(broken, () => says("second", "end_turn"));
  assert.equal(await ask(), "second");
  replies(broken, () => says("", "end_turn"), () => says("third", "end_turn"));
  assert.equal(await ask(), "third");
  assert.deepEqual(seen.map((s) => s.body.model), [...GATEWAY_MODELS]);
  assert.ok(logs.some((l) => l.includes(GATEWAY_MODELS[0]) && l.includes("HTTP 400")));
  assert.ok(!logs.join().includes("secret prompt"));
});

test("a refusal counts as a failure", async () => {
  replies(() => says("", "refusal"), () => says("ok", "end_turn"));
  assert.equal(await ask(), "ok");
});

test("when every model fails the call fails, after one try each", async () => {
  replies(broken, broken, broken);
  await assert.rejects(ask(), /got no answer/);
  assert.equal(seen.length, 3);
});

test("an answer cut off after its first words never switches models", async () => {
  for (const stop of ["max_tokens", undefined]) {
    let shown = "";
    replies(() => says("half", stop), () => says("other", "end_turn"));
    await assert.rejects(ask((text) => (shown += text)));
    assert.equal(shown, "half");
    assert.equal(seen.length, 1);
  }
});

test("text nobody saw yet can still be replaced by the next model", async () => {
  replies(() => says("half", "max_tokens"), () => says("whole", "end_turn"));
  assert.equal(await ask(), "whole");
});

test("the time limit covers all models together, and leaving stops the call", async () => {
  const hang: typeof fetch = (_url, init) => {
    seen.push({} as Seen);
    return new Promise((_, reject) => init!.signal!.addEventListener("abort", () => reject(init!.signal!.reason)));
  };
  seen = [];
  globalThis.fetch = hang;
  const options = { user: "x", maxOutputTokens: 10 };
  await assert.rejects(askGateway("test", { ...options, totalMs: 30 }, (t) => t));
  assert.equal(seen.length, 1);
  const gone = new AbortController();
  setTimeout(() => gone.abort(), 20);
  await assert.rejects(askGateway("test", { ...options, totalMs: 5_000, signal: gone.signal }, (t) => t));
  assert.equal(seen.length, 2);
});

test("a visitor's key goes only to its own provider, whatever the environment says", async () => {
  process.env.OPENAI_BASE_URL = "https://elsewhere.example";
  for (const [model, host] of [
    ["claude-sonnet-5-6", "api.anthropic.com"],
    ["gemini-3.8-flash", "generativelanguage.googleapis.com"],
    ["gpt-6-luna", "api.openai.com"],
  ] as const) {
    replies(broken);
    await assert.rejects(
      streamModel(modelWithKey(model, "visitor-key"), { user: "x", maxOutputTokens: 10 }, () => {})
    );
    assert.equal(new URL(seen[0].url).host, host);
    assert.ok(!seen[0].url.includes("visitor-key"));
    const sent = JSON.stringify([...seen[0].headers]);
    assert.ok(sent.includes("visitor-key") && !sent.includes("gateway-token") && !sent.includes("sk-provider-key"));
  }
});

test("the pool is split by points and never overspent", () => {
  const split = sharePool([{ score: 1 }, { score: 1 }, { score: 1 }], 100);
  assert.deepEqual(split.map((s) => s.amount), [33, 33, 33]);
  assert.deepEqual(sharePool([{ score: 0 }], 100).map((s) => s.amount), [0]);
});
