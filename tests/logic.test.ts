import assert from "node:assert/strict";
import { test } from "node:test";
import { MockLanguageModelV3, simulateReadableStream } from "ai/test";
import { streamModel } from "@/server/gateway";
import { readJson } from "@/server/http";

type Part = Record<string, unknown> & { type: string };

const modelSaying = (parts: Part[]) =>
  new MockLanguageModelV3({
    doStream: async () => ({ stream: simulateReadableStream({ chunks: parts as never[] }) }),
  });
const finish: Part = {
  type: "finish",
  finishReason: { unified: "stop", raw: "stop" },
  usage: {
    inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
    outputTokens: { total: 1, text: 1, reasoning: 0 },
  },
};
const collect = async (parts: Part[]) => {
  let out = "";
  await streamModel({ model: modelSaying(parts) }, { user: "hi", maxOutputTokens: 10 }, (t) => (out += t));
  return out;
};

test("a model that never says a word is given up on", async () => {
  const silent = new MockLanguageModelV3({
    doStream: ({ abortSignal }) =>
      new Promise((_, reject) => abortSignal?.addEventListener("abort", () => reject(abortSignal.reason))),
  });
  await assert.rejects(streamModel({ model: silent }, { user: "hi", maxOutputTokens: 10 }, () => {}, 20));
});

test("a model stream writes its text", async () => {
  const out = await collect([
    { type: "text-start", id: "1" },
    { type: "text-delta", id: "1", delta: "hel" },
    { type: "text-delta", id: "1", delta: "lo" },
    { type: "text-end", id: "1" },
    finish,
  ]);
  assert.equal(out, "hello");
});

test("an answer that hits the length limit is reported as cut off", async () => {
  const parts = [
    { type: "text-start", id: "1" },
    { type: "text-delta", id: "1", delta: "half" },
    { type: "text-end", id: "1" },
    { ...finish, finishReason: { unified: "length", raw: "length" } },
  ];
  const run = (chunks: Part[]) => streamModel({ model: modelSaying(chunks) }, { user: "hi", maxOutputTokens: 10 }, () => {});
  assert.equal(await run(parts), true);
  assert.equal(await run([...parts.slice(0, 3), finish]), false);
});

test("only JSON requests are read, so another site's form can't log someone in", async () => {
  const post = (type: string) =>
    readJson(new Request("http://x", { method: "POST", headers: { "content-type": type }, body: '{"a":1}' }));
  assert.deepEqual(await post("application/json"), { a: 1 });
  assert.equal(await post("text/plain"), null);
});

test("a provider error or an empty answer throws instead of looking finished", async () => {
  await assert.rejects(collect([{ type: "error", error: new Error("quota") }]), /quota/);
  await assert.rejects(collect([finish]), /no text/);
});