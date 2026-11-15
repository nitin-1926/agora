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