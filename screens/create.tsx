"use client";
import { type PromptType } from "@/lib/display";

const MAX_CONTENT = 20_000;

const PLACEHOLDERS: Record<PromptType, string> = {
  prompt: "Write a {{tone}} product update about {{feature}}.\n\nInclude:\n- what changed\n- who it helps",
  persona: "You are a senior code reviewer.\n\nYour role:\n- …\n\nWhen something is unclear, ask before assuming.",
  rules: "# Project rules\n\n## Code style\n- …\n\n## Before you finish\n- Run the tests",
};