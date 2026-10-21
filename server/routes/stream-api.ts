import { z } from "zod";
import { HttpError } from "../http";
import { storage } from "../storage";
import { MAX_CONTENT } from "./helpers";

const DAY = 86_400;

/** Takes the credits up front, so parallel requests can't spend the same ones twice. */
async function charge(userId: string, cost: number, what: string) {
  if (await storage.deductCredits(userId, cost, what)) return;
  const balance = await storage.getCreditBalance(userId);
  throw new HttpError(402, "You're out of credits. Claim a pack on the Credits page.", { required: cost, balance });
}

/* ---------- enhance ---------- */

const KINDS = {
  prompt: "prompt. Improve its precision, structure and constraints, and use {{placeholders}} where the reader must supply something",
  persona: "agent persona. Improve its role, behaviour rules, structure and handling of edge cases",
  rules: "rules file for an AI coding agent. Make each rule specific, checkable and free of overlap",
} as const;

const enhanceSchema = z.object({
  content: z.string().trim().min(1, "Write something to enhance first").max(MAX_CONTENT),
  type: z.enum(["prompt", "persona", "rules"]).default("prompt"),
});