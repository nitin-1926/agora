import type { Prompt } from "@shared/schema";
import { HttpError, authed, json, requireId } from "../http";
import { storage } from "../storage";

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

export const apiPromptDelete = (idParam: string) =>
  authed("Failed to delete prompt", async (userId) => {
    await storage.deletePrompt(await ownPrompt(idParam, userId));
    return json({ ok: true });
  });

export const apiPromptStar = (idParam: string) =>
  authed("Failed to star prompt", async (userId) => {
    const prompt = await readablePrompt(requireId(idParam), userId);
    return json({ starred: await storage.toggleStar(userId, prompt.id) });
  });