import assert from "node:assert/strict";
import { test } from "node:test";
import { MockLanguageModelV3, simulateReadableStream } from "ai/test";
import { streamModel } from "@/server/gateway";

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