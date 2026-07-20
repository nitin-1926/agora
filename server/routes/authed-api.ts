import type { Prompt } from "@shared/schema";
import { HttpError, authed, json, requireId } from "../http";
import { enforceLimit } from "../rate-limit";
import { storage } from "../storage";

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

const withoutCover = ({ coverImage: _omit, ...prompt }: Prompt) => prompt;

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