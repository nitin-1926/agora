import { z } from "zod";
import { ENHANCE_COST, REVIEW_COST } from "@shared/economy";
import { PROVIDERS, type ProviderId } from "@shared/providers";
import type { Prompt } from "@shared/schema";
import { fillVariables } from "@shared/variables";
import { rankOutputs, scoreOutput, streamEnhance } from "../ai";
import { failureReason } from "../gateway";
import { HttpError, authed, json, parseBody, sseStream } from "../http";
import { isModelKey, modelInfo, streamRun, type ModelKey } from "../playground";
import { enforceLimit } from "../rate-limit";
import { storage } from "../storage";
import { readKey } from "../user-keys";
import { MAX_CONTENT } from "./helpers";

const DAY = 86_400;
const MAX_CONTEXT = 60_000;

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

/* ---------- run ---------- */

const runSchema = z
  .object({
    promptIds: z
      .array(z.number().int().positive())
      .max(5, "Pick at most 5 prompts")
      .default([])
      .transform((ids) => [...new Set(ids)]),
    collectionId: z.number().int().positive().optional(),
    models: z
      .array(z.string())
      .min(1, "Pick a model")
      .max(4, "Pick at most 4 models")
      .transform((keys) => [...new Set(keys)]),
    userInput: z.string().trim().max(10_000).default(""),
    variables: z.record(z.string().max(5_000)).default({}),
    /** Score the answers, and rank them when there are several. Costs credits. */
    review: z.boolean().default(false),
  })
  .refine((b) => b.promptIds.length > 0 || b.collectionId, "Pick a prompt or a collection")
  .refine((b) => b.promptIds.length <= 1 || b.models.length === 1, "Compare prompts or models, not both at once");

type Job = {
  key: string;
  label: string;
  model: ModelKey;
  apiKey: string;
  prompt: Pick<Prompt, "id" | "userId" | "title"> | null;
  systemPrompt: string;
};

/** The visitor's own keys for these models, so a run never costs Agora anything. */
async function keysFor(userId: string, models: ModelKey[]): Promise<Map<ProviderId, string>> {
  const providers = [...new Set(models.map((model) => modelInfo(model).provider))];
  const keys = new Map<ProviderId, string>();
  for (const provider of providers) {
    const key = await readKey(userId, provider);
    if (!key) throw new HttpError(400, `Add your ${PROVIDERS[provider].label} API key to run this model`);
    keys.set(provider, key);
  }
  return keys;
}

/**
 * Runs one or more jobs side by side: several prompts on one model, one prompt on
 * several models, or a collection as shared context.
 *
 * Events: {start, label, model} · {key, content} · {finish, latencyMs, cutOff} ·
 * {scored, scores} · {fail, message} · {done, ranking}
 */
export const apiRun = (body: unknown) =>
  authed("Failed to start the run", async (userId) => {
    const { promptIds, collectionId, models, userInput, variables, review } = parseBody(runSchema, body);
    const picks = models.filter(isModelKey);
    if (picks.length !== models.length) throw new HttpError(400, "That model isn't available");
    const apiKeys = await keysFor(userId, picks);

    const picked = await Promise.all(promptIds.map((id) => storage.getReadablePrompt(id, userId)));
    const prompts = picked.filter((p): p is Prompt => !!p && !!p.content.trim());
    if (prompts.length !== promptIds.length) {
      throw new HttpError(404, "One of these prompts is empty or no longer available");
    }
    const context = collectionId ? await collectionContext(collectionId, userId) : "";
    if (!userInput && prompts.length === 0) throw new HttpError(400, "Write a message to run");

    const jobs: Job[] = (prompts.length ? prompts : [null]).flatMap((prompt) =>
      picks.map((model) => ({
        key: `${prompt?.id ?? "collection"}:${model}`,
        label: picks.length > 1 || !prompt ? modelInfo(model).label : prompt.title,
        model,
        apiKey: apiKeys.get(modelInfo(model).provider)!,
        prompt: prompt && { id: prompt.id, userId: prompt.userId, title: prompt.title },
        systemPrompt: [context, prompt && fillVariables(prompt.content, variables)].filter(Boolean).join("\n\n"),
      }))
    );
    // Filling a repeated {{variable}} can multiply a small prompt into megabytes.
    if (jobs.some((job) => job.systemPrompt.length > MAX_CONTEXT)) {
      throw new HttpError(400, "That's too much text for one run. Shorten what you filled in.");
    }
    await enforceLimit(`run:${userId}`, 60, 3600, "That's 60 runs in an hour. Take a break and try again later.");
    if (review) await charge(userId, REVIEW_COST, "Answer review");

    return sseStream(async (write, signal) => {
      let reviewed = false;
      try {
        const outputs = await Promise.all(
          jobs.map((job) =>
            runJob(job, { userId, collectionId, userInput, write, signal }).then(async (done) => {
              if (!done || !review || signal.aborted) return done;
              const scores = await scoreOutput(userInput || job.systemPrompt, done.output, signal);
              if (scores) {
                reviewed = true;
                await storage.updatePromptRun(done.runId, { scores });
              }
              write({ scored: job.key, scores });
              return done;
            })
          )
        );
        const finished = outputs.filter((o) => o !== null);
        const ranking =
          review && finished.length > 1 && !signal.aborted
            ? await rankOutputs(userInput || jobs[0].systemPrompt, finished, signal)
            : null;
        if (ranking) reviewed = true;
        write({ done: true, ranking });
      } finally {
        if (review && !reviewed) await storage.addCredits(userId, REVIEW_COST, "refund", "Refund: Answer review");
      }
    });
  });

async function collectionContext(collectionId: number, userId: string): Promise<string> {
  const collection = await storage.getCollectionById(collectionId);
  if (collection?.userId !== userId) throw new HttpError(404, "Collection not found");
  const items = await storage.getCollectionContents(collectionId, userId);
  if (items.length === 0) throw new HttpError(400, "This collection is empty");
  const context = items.map((p) => `# ${p.title}\n\n${p.content}`).join("\n\n---\n\n");
  if (context.length > MAX_CONTEXT) {
    throw new HttpError(400, "This collection is too long to run at once. Remove a few prompts first.");
  }
  return context;
}

/** What the visitor can do about a failed run. Their provider's own message may quote the key, so it isn't shown. */
function failureMessage(err: unknown, provider: ProviderId): string {
  const { label } = PROVIDERS[provider];
  const reason = failureReason(err);
  if (reason === "HTTP 401" || reason === "HTTP 403") return `${label} refused your API key. Check it on the API keys page.`;
  if (reason === "HTTP 429") return `Your ${label} account is out of quota or being rate limited.`;
  return "The model didn't answer. Try again, or pick another one.";
}

/** One model call on the visitor's key, kept in their run history. Null when it failed. */
async function runJob(
  { key, label, model, apiKey, prompt, systemPrompt }: Job,
  {
    userId,
    collectionId,
    userInput,
    write,
    signal,
  }: {
    userId: string;
    collectionId?: number;
    userInput: string;
    write: (event: unknown) => void;
    signal: AbortSignal;
  }
): Promise<{ key: string; output: string; runId: number } | null> {
  const { provider } = modelInfo(model);
  let output = "";
  try {
    write({ start: key, label, model });
    const run = await storage.createPromptRun({
      userId,
      promptId: prompt?.id ?? null,
      collectionId: collectionId ?? null,
      model,
      provider,
      userInput,
      systemPrompt,
    });

    const startedAt = Date.now();
    let failure: unknown;
    let cutOff = false;
    try {
      // With nothing typed, the filled-in prompt is itself the message.
      cutOff = await streamRun(
        model,
        apiKey,
        {
          system: userInput ? systemPrompt : undefined,
          user: userInput || systemPrompt,
          maxOutputTokens: 8192,
          signal,
        },
        (text) => {
          output += text;
          write({ key, content: text });
        }
      );
    } catch (err) {
      failure = err;
    }
    const latencyMs = Date.now() - startedAt;
    await storage.updatePromptRun(run.id, {
      output,
      latencyMs,
      tokenCount: Math.ceil((systemPrompt.length + userInput.length + output.length) / 4),
    });
    // Leaving halfway through still counts: the text was generated and is kept in history.
    if (failure && !(signal.aborted && output !== "")) throw failure;

    write({ finish: key, latencyMs, cutOff });
    if (prompt) {
      await storage.trackEngagement(prompt.id, "run");
      await storage.engage(userId, [prompt.id], "run");
    }
    return { key, output, runId: run.id };
  } catch (err) {
    if (!signal.aborted) console.error(`Run failed on ${model}: ${failureReason(err)}`);
    write({ fail: key, message: failureMessage(err, provider) });
    return null;
  }
}
