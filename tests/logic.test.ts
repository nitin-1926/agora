import assert from "node:assert/strict";
import { test } from "node:test";
import { MockLanguageModelV3, simulateReadableStream } from "ai/test";
import { z } from "zod";
import { extractVariables, fillVariables, splitVariables } from "@shared/variables";
import { parseJsonReply, runScoresSchema } from "@/server/ai";
import { streamModel } from "@/server/gateway";
import { HttpError, dataUrlImage, parsePage, readJson, requireId } from "@/server/http";
import { createPromptSchema, profileSchema } from "@/server/routes/helpers";
import { exploreHref, readFilters } from "@/lib/filters";
import { safeReturnTo } from "@/lib/navigation";
import { parseSSE } from "@/lib/streaming";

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

test("scores are read from fenced JSON, clamped, and zero survives", () => {
  assert.deepEqual(
    parseJsonReply(runScoresSchema, 'Sure:\n```json\n{"relevance": 0, "coherence": 140, "helpfulness": 71.6}\n```'),
    { relevance: 0, coherence: 100, helpfulness: 72 }
  );
  assert.deepEqual(parseJsonReply(z.array(z.number()), "Ranked: [2, 1]"), [2, 1]);
  assert.equal(parseJsonReply(runScoresSchema, '{"relevance": "high"}'), null);
  assert.equal(parseJsonReply(runScoresSchema, "{not json}"), null);
});

test("variables are found once each and filled only when given", () => {
  const text = "Hi {{ name }}, about {{topic}} and {{name}}";
  assert.deepEqual(extractVariables(text), ["name", "topic"]);
  assert.equal(fillVariables(text, { name: "Mira $&" }), "Hi Mira $&, about {{topic}} and Mira $&");
  assert.equal(fillVariables("{{constructor}}", {}), "{{constructor}}");
});

test("splitting around variables loses no text", () => {
  const text = "{{a}} then {{ b }}.";
  const parts = splitVariables(text);
  assert.equal(parts.map((p) => p.text).join(""), text);
  assert.deepEqual(parts.filter((p) => p.variable).map((p) => p.text), ["{{a}}", "{{ b }}"]);
});

test("explore filters ignore unknown values and survive a round trip", () => {
  const junk = readFilters({ sort: "constructor", type: "x", q: ["a", "b"], tag: "  " });
  assert.equal(exploreHref(junk), "/explore");
  assert.equal(exploreHref(readFilters({ sort: "newest", tag: "c++" })), "/explore?sort=newest&tag=c%2B%2B");
});

test("stream events survive being split anywhere, even inside a character", async () => {
  const bytes = new TextEncoder().encode('data: {"t":"é"}\n\ndata: {"t":"2"}\n\n');
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      for (const byte of bytes) c.enqueue(Uint8Array.of(byte));
      c.close();
    },
  });
  const seen: unknown[] = [];
  for await (const event of parseSSE(body)) seen.push(event);
  assert.deepEqual(seen, [{ t: "é" }, { t: "2" }]);
});

test("ids and paging reject junk", () => {
  assert.equal(requireId("12"), 12);
  for (const bad of ["12abc", "0", "-1", "99999999999", ""]) assert.throws(() => requireId(bad), HttpError);
  const page = (q: string) => parsePage(new URLSearchParams(q));
  assert.deepEqual(page("limit=abc&offset=-5"), { limit: 20, offset: 0 });
  assert.deepEqual(page("limit=-1"), { limit: 1, offset: 0 });
  assert.deepEqual(page("limit=99999&offset=40"), { limit: 50, offset: 40 });
});

test("images must be inline rasters", () => {
  const png = "data:image/png;base64,iVBORw0KGgo=";
  assert.equal(dataUrlImage(png, "public").headers.get("content-type"), "image/png");
  assert.throws(() => dataUrlImage("data:text/html;base64,PGI+", "public"), HttpError);
  const cover = (coverImage: string) => createPromptSchema.safeParse({ title: "t", coverImage }).success;
  assert.ok(cover(png));
  assert.ok(!cover("https://example.com/pixel.gif"));
  assert.ok(!cover("data:image/svg+xml;base64,PHN2Zz4="));
  assert.ok(!profileSchema.safeParse({ bannerUrl: "javascript:alert(1)" }).success);
});

test("tags are cleaned and deduplicated", () => {
  assert.deepEqual(createPromptSchema.parse({ title: "t", tags: ["AI", "ai ", "<b>x</b>"] }).tags, ["ai", "x"]);
});

test("login only returns to pages on this site", () => {
  assert.equal(safeReturnTo("/run?promptId=5#x"), "/run?promptId=5#x");
  for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", null, ""]) {
    assert.equal(safeReturnTo(bad), "/");
  }
});
