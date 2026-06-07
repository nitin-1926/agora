import type { Prompt } from "@shared/schema";
import { HttpError, requireId } from "../http";
import { storage } from "../storage";

async function ownPrompt(idParam: string, userId: string): Promise<Prompt> {
  const prompt = await storage.getPromptById(requireId(idParam));
  if (prompt?.userId !== userId) throw new HttpError(404, "Not found");
  return prompt;
}