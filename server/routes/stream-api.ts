import { z } from "zod";
import { ENHANCE_COST } from "@shared/economy";
import { streamEnhance } from "../ai";
import { failureReason } from "../gateway";
import { HttpError, authed, parseBody, sseStream } from "../http";
import { enforceLimit } from "../rate-limit";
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

export const apiEnhance = (body: unknown) =>
  authed("Failed to enhance", async (userId) => {
    const { content, type } = parseBody(enhanceSchema, body);
    await enforceLimit(`enhance:${userId}`, 20, DAY, "You've used today's 20 enhancements. Try again tomorrow.");
    await charge(userId, ENHANCE_COST, "Enhance");
    return sseStream(async (write, signal) => {
      let started = false;
      try {
        await streamEnhance(
          {
            system: `You are an expert prompt engineer. Rewrite the user's ${KINDS[type]}. Keep the original intent and language. Return only the rewritten text, with no preamble and no code fence.`,
            user: content,
            maxOutputTokens: 16_384,
            signal,
          },
          (text) => {
            started = true;
            write({ content: text });
          }
        );
        write({ done: true });
      } catch (err) {
        // Stopping a rewrite that was already arriving still counts as using it.
        if (signal.aborted && started) return;
        if (!signal.aborted) console.error("Enhance failed:", failureReason(err));
        await storage.addCredits(userId, ENHANCE_COST, "refund", "Refund: Enhance");
        write({
          error: started
            ? "The rewrite was interrupted. Your text is unchanged and the credit was returned."
            : "Enhance isn't available right now. Your text is unchanged and the credit was returned.",
        });
      }
    });
  });