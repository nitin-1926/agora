import { MockLanguageModelV3, simulateReadableStream } from "ai/test";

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