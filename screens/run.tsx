"use client";
import type { RankedOutput, RunScores } from "@shared/types";

const MAX_PROMPTS = 5;
const MAX_MODELS = 4;

type Picked = { id: number; title: string };

type Result = {
  key: string;
  label: string;
  output: string;
  state: "running" | "done" | "failed";
  message?: string;
  /** Undefined until the review comes back; null when there isn't one. */
  scores?: RunScores | null;
  latencyMs?: number;
  cutOff?: boolean;
};

type RunEvent = {
  start?: string;
  label?: string;
  key?: string;
  content?: string;
  finish?: string;
  cutOff?: boolean;
  scored?: string;
  scores?: RunScores | null;
  latencyMs?: number;
  fail?: string;
  message?: string;
  done?: boolean;
  ranking?: RankedOutput[] | null;
  error?: string;
};

function applyEvent(results: Result[], event: RunEvent): Result[] {
  const update = (key: string, patch: (result: Result) => Partial<Result>) =>
    results.map((r) => (r.key === key ? { ...r, ...patch(r) } : r));
  if (event.start) {
    return [...results, { key: event.start, label: event.label ?? "", output: "", state: "running" }];
  }
  if (event.finish) return update(event.finish, () => ({ state: "done", latencyMs: event.latencyMs, cutOff: event.cutOff }));
  if (event.scored) return update(event.scored, () => ({ scores: event.scores }));
  if (event.fail) {
    const failed = { state: "failed", message: event.message } as const;
    return results.some((r) => r.key === event.fail)
      ? update(event.fail, () => failed)
      : [...results, { key: event.fail, label: "Not run", output: "", ...failed }];
  }
  if (event.key && event.content) return update(event.key, (r) => ({ output: r.output + event.content }));
  return results;
}