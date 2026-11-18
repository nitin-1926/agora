import { after } from "next/server";
import { z } from "zod";
import { PROVIDERS, PROVIDER_IDS } from "@shared/providers";
import type { Collection, Prompt } from "@shared/schema";
import { scorePromptQuality } from "../ai";
import { HttpError, authed, json, parseBody, parsePage, requireId } from "../http";
import { keyIsAccepted } from "../playground";
import { enforceLimit, withinLimit } from "../rate-limit";
import { isUniqueViolation, slugify, storage } from "../storage";
import { listKeys, removeKey, saveKey } from "../user-keys";
import {
  collectionNameSchema,
  commentSchema,
  createPromptSchema,
  profileSchema,
  updatePromptSchema,
} from "./helpers";

const DAY = 86_400;

/** Scores after the response is sent; `after` keeps a serverless instance alive for it. */
function scoreLater(prompt: Prompt) {
  after(async () => {
    if (!prompt.content.trim()) return;
    if (!(await withinLimit(`score:${prompt.userId}`, 40, DAY))) return;
    const result = await scorePromptQuality(prompt);
    if (result) await storage.setPromptQualityScore(prompt, result.score, result.rationale);
  });
}

/** Stops one account from flooding the library or pumping a prompt's fork count. */
const limitWrites = (userId: string, what: string, perHour: number) =>
  enforceLimit(`${what}:${userId}`, perHour, 3600, "That's a lot at once. Wait a while and try again.");

async function ownPrompt(idParam: string, userId: string): Promise<Prompt> {
  const prompt = await storage.getPromptById(requireId(idParam));
  if (prompt?.userId !== userId) throw new HttpError(404, "Not found");
  return prompt;
}

async function readablePrompt(id: number, userId: string): Promise<Prompt> {
  const prompt = await storage.getReadablePrompt(id, userId);
  if (!prompt) throw new HttpError(404, "Not found");
  return prompt;
}

async function ownCollection(idParam: string, userId: string): Promise<Collection> {
  const collection = await storage.getCollectionById(requireId(idParam));
  if (collection?.userId !== userId) throw new HttpError(404, "Collection not found");
  return collection;
}

const withoutCover = ({ coverImage: _omit, ...prompt }: Prompt) => prompt;

/* ---------- prompts ---------- */

function requirePublishable({ status, content, description }: Prompt | z.output<typeof createPromptSchema>) {
  if (status !== "published") return;
  if (!content.trim()) throw new HttpError(400, "Add some content before publishing");
  if (!description.trim()) throw new HttpError(400, "Add a description before publishing");
}

export const apiPromptCreate = (body: unknown) =>
  authed("Failed to create prompt", async (userId) => {
    const data = parseBody(createPromptSchema, body);
    requirePublishable(data);
    const slug = `${slugify(data.title)}-${Date.now().toString(36)}`;
    await limitWrites(userId, "prompt", 40);
    const prompt = await storage.createPrompt({ ...data, userId, slug });
    if (prompt.status === "published") scoreLater(prompt);
    return json(withoutCover(prompt), 201);
  });

export const apiPromptPatch = (idParam: string, body: unknown) =>
  authed("Failed to update prompt", async (userId) => {
    const before = await ownPrompt(idParam, userId);
    const data = parseBody(updatePromptSchema, body);
    const next = { ...before, ...data };
    requirePublishable(next);
    const rewritten =
      next.content !== before.content ||
      next.title !== before.title ||
      next.description !== before.description;
    const updated = await storage.updatePrompt(before.id, {
      ...data,
      ...(rewritten && { qualityScore: null, qualityScoreRationale: null, qualityScoredAt: null }),
    });
    if (!updated) throw new HttpError(404, "Not found");
    if (updated.status === "published" && updated.qualityScore === null) scoreLater(updated);
    return json(withoutCover(updated));
  });

export const apiPromptDelete = (idParam: string) =>
  authed("Failed to delete prompt", async (userId) => {
    await storage.deletePrompt(await ownPrompt(idParam, userId));
    return json({ ok: true });
  });

export const apiPromptFork = (idParam: string) =>
  authed("Failed to fork prompt", async (userId) => {
    const source = await readablePrompt(requireId(idParam), userId);
    if (source.userId === userId) throw new HttpError(400, "This prompt is already yours");
    await limitWrites(userId, "fork", 20);
    return json(withoutCover(await storage.forkPrompt(userId, source)), 201);
  });

export const apiPromptStar = (idParam: string) =>
  authed("Failed to star prompt", async (userId) => {
    const prompt = await readablePrompt(requireId(idParam), userId);
    return json({ starred: await storage.toggleStar(userId, prompt.id) });
  });

export const apiStars = () =>
  authed("Failed to load stars", async (userId) => json(await storage.getUserStarredPromptIds(userId)));

export const apiStarAll = (creatorId: string, body: unknown) =>
  authed("Failed to update stars", async (userId) => {
    const { starred } = parseBody(z.object({ starred: z.boolean() }), body);
    if (creatorId === userId) throw new HttpError(400, "These prompts are yours");
    await storage.starAllByCreator(userId, creatorId, starred);
    return json({ starred });
  });

/* ---------- comments ---------- */

export const apiCommentCreate = (idParam: string, body: unknown) =>
  authed("Failed to post comment", async (userId) => {
    const prompt = await readablePrompt(requireId(idParam), userId);
    const { content, parentId } = parseBody(commentSchema, body);
    if (parentId) {
      const parent = await storage.getCommentById(parentId);
      if (parent?.promptId !== prompt.id || parent.parentId || parent.isDeleted) {
        throw new HttpError(400, "That comment can't be replied to");
      }
    }
    await limitWrites(userId, "comment", 30);
    const comment = await storage.createComment({
      userId,
      promptId: prompt.id,
      content,
      parentId: parentId ?? null,
    });
    return json(comment, 201);
  });

/** Allowed for the comment's author and for the owner of the prompt it is on. */
export const apiCommentDelete = (idParam: string) =>
  authed("Failed to delete comment", async (userId) => {
    const comment = await storage.getCommentById(requireId(idParam));
    if (!comment) throw new HttpError(404, "Comment not found");
    if (comment.userId !== userId) {
      const prompt = await storage.getPromptById(comment.promptId);
      if (prompt?.userId !== userId) throw new HttpError(403, "You can't delete this comment");
    }
    await storage.deleteComment(comment.id);
    return json({ ok: true });
  });

/* ---------- profile ---------- */

export const apiProfileUpdate = (body: unknown) =>
  authed("Failed to update profile", async (userId) => {
    const data = parseBody(profileSchema, body);
    try {
      await storage.updateUserProfile(userId, data);
    } catch (err) {
      if (isUniqueViolation(err)) throw new HttpError(409, "That handle is taken");
      throw err;
    }
    return json(await storage.getSelf(userId));
  });

/* ---------- collections ---------- */

/** With `?promptId=`, each collection also says whether it holds that prompt. */
export const apiCollectionsList = (req: Request) =>
  authed("Failed to load collections", async (userId) => {
    const promptId = new URL(req.url).searchParams.get("promptId");
    return json(await storage.getCollectionsByUserId(userId, promptId ? requireId(promptId) : undefined));
  });

export const apiCollectionsCreate = (body: unknown) =>
  authed("Failed to create collection", async (userId) => {
    const { name } = parseBody(collectionNameSchema, body);
    await limitWrites(userId, "collection", 40);
    return json(await storage.createCollection(userId, name), 201);
  });

export const apiCollectionsPatch = (idParam: string, body: unknown) =>
  authed("Failed to rename collection", async (userId) => {
    const collection = await ownCollection(idParam, userId);
    if (collection.isDefault) throw new HttpError(400, "Favourites can't be renamed");
    const { name } = parseBody(collectionNameSchema, body);
    return json(await storage.updateCollectionName(collection.id, name));
  });

export const apiCollectionsDelete = (idParam: string) =>
  authed("Failed to delete collection", async (userId) => {
    const collection = await ownCollection(idParam, userId);
    if (collection.isDefault) throw new HttpError(400, "Favourites can't be deleted");
    await storage.deleteCollection(collection.id);
    return json({ ok: true });
  });

export const apiCollectionItemsGet = (idParam: string) =>
  authed("Failed to load collection", async (userId) => {
    const collection = await ownCollection(idParam, userId);
    return json(await storage.getCollectionCards(collection.id, userId));
  });

export const apiCollectionItemsPost = (idParam: string, body: unknown) =>
  authed("Failed to save to collection", async (userId) => {
    const collection = await ownCollection(idParam, userId);
    const { promptId } = parseBody(z.object({ promptId: z.number().int().positive() }), body);
    const prompt = await readablePrompt(promptId, userId);
    await storage.addToCollection(collection.id, prompt.id);
    return json({ ok: true }, 201);
  });

export const apiCollectionItemDelete = (idParam: string, promptIdParam: string) =>
  authed("Failed to remove from collection", async (userId) => {
    const collection = await ownCollection(idParam, userId);
    await storage.removeFromCollection(collection.id, requireId(promptIdParam));
    return json({ ok: true });
  });

/* ---------- dashboard ---------- */

export const apiDashboardStats = () =>
  authed("Failed to load stats", async (userId) => json(await storage.getDashboardStats(userId)));

export const apiDashboardAnalytics = () =>
  authed("Failed to load analytics", async (userId) => json(await storage.getDashboardAnalytics(userId)));

export const apiDashboardPrompts = () =>
  authed("Failed to load your prompts", async (userId) => json(await storage.getPromptsByUserId(userId, true)));

export const apiRunsList = (req: Request) =>
  authed("Failed to load runs", async (userId) => {
    const { limit, offset } = parsePage(new URL(req.url).searchParams);
    return json(await storage.getRunsByUserId(userId, limit, offset));
  });

/* ---------- API keys ---------- */

const providerSchema = z.enum(PROVIDER_IDS);

/** Printable ASCII only: the key goes into a request header. */
const keySchema = z.object({
  provider: providerSchema,
  key: z
    .string()
    .trim()
    .regex(/^[\x21-\x7e]{20,300}$/, "That doesn't look like an API key"),
});

export const apiKeysList = () => authed("Failed to load API keys", async (userId) => json(await listKeys(userId)));

export const apiKeySave = (body: unknown) =>
  authed("Failed to save the API key", async (userId) => {
    const parsed = keySchema.safeParse(body);
    // Not `parseBody`: nothing about a rejected key goes back out.
    if (!parsed.success) throw new HttpError(400, "That doesn't look like an API key");
    const { provider, key } = parsed.data;
    await limitWrites(userId, "key", 20);
    if (!(await keyIsAccepted(provider, key))) {
      throw new HttpError(400, `${PROVIDERS[provider].label} doesn't accept this key`);
    }
    await saveKey(userId, provider, key);
    return json(await listKeys(userId));
  });

export const apiKeyDelete = (provider: string) =>
  authed("Failed to remove the API key", async (userId) => {
    const parsed = providerSchema.safeParse(provider);
    if (!parsed.success) throw new HttpError(404, "Not found");
    await removeKey(userId, parsed.data);
    return json(await listKeys(userId));
  });

/* ---------- credits and earnings ---------- */

export const apiCreditsBalance = () =>
  authed("Failed to load balance", async (userId) => {
    await storage.settlePools();
    return json({ balance: await storage.getCreditBalance(userId) });
  });

export const apiCreditsHistory = () =>
  authed("Failed to load credit history", async (userId) => json(await storage.getCreditHistory(userId)));

const PACKS = { starter: 100, pro: 500, power: 1000 } as const;

export const apiCreditsAdd = (body: unknown) =>
  authed("Failed to add credits", async (userId) => {
    const { tier } = parseBody(z.object({ tier: z.enum(["starter", "pro", "power"]) }), body);
    if (!(await storage.claimPack(userId, PACKS[tier], `Beta pack: ${tier}`))) {
      throw new HttpError(409, "You've already claimed this pack");
    }
    return json({ balance: await storage.getCreditBalance(userId) });
  });

export const apiPayoutsEligibility = () =>
  authed("Failed to load eligibility", async (userId) => {
    await storage.settlePools();
    return json(await storage.getPayoutEligibility(userId));
  });

export const apiPayoutsList = () =>
  authed("Failed to load payouts", async (userId) => json(await storage.getPayoutsByUserId(userId)));

export const apiPayoutsRequest = (body: unknown) =>
  authed("Failed to request payout", async (userId) => {
    const { amount } = parseBody(
      z.object({ amount: z.number().int().min(50, "Minimum payout is 50 credits") }),
      body
    );
    if (!(await storage.getPayoutEligibility(userId)).isEligible) {
      throw new HttpError(403, "You don't meet the payout criteria yet");
    }
    const payout = await storage.createPayout(userId, amount);
    if (!payout) throw new HttpError(402, "That is more than your unpaid earnings");
    return json(payout);
  });

export const apiEarnings = () =>
  authed("Failed to load earnings", async (userId) => {
    await storage.settlePools();
    return json(await storage.getEarnings(userId));
  });
