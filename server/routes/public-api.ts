import { after } from "next/server";
import { z } from "zod";
import { getOptionalUserId } from "@/lib/get-session";
import { ensureHandle } from "../auth-users";
import { HttpError, clientIp, dataUrlImage, handle, json, parseBody, parsePage, requireId } from "../http";
import { allModels } from "../playground";
import { withinLimit } from "../rate-limit";
import { storage } from "../storage";

const notFound = () => new HttpError(404, "Not found");

export const apiFeed = (req: Request) =>
  handle("Failed to load prompts", async () => {
    const { searchParams } = new URL(req.url);
    const text = (name: string) => searchParams.get(name)?.trim().slice(0, 200) || undefined;
    return json(
      await storage.listPrompts({
        q: text("q"),
        type: text("type"),
        sort: text("sort"),
        tag: text("tag"),
        ...parsePage(searchParams),
      })
    );
  });

export const apiTags = () => handle("Failed to load tags", async () => json(await storage.getTags()));

export const apiCreatorsTop = () =>
  handle("Failed to load creators", async () => json(await storage.getTopCreators()));

export const apiModels = () => handle("Failed to load models", async () => json(allModels()));

export const apiPromptGet = (idParam: string) =>
  handle("Failed to load prompt", async () => {
    const prompt = await storage.getPromptDetail(requireId(idParam), await getOptionalUserId());
    if (!prompt) throw notFound();
    return json(prompt);
  });

export const apiPromptCover = (idParam: string) =>
  handle("Failed to load cover", async () => {
    const prompt = await storage.getReadablePrompt(requireId(idParam), await getOptionalUserId());
    return dataUrlImage(prompt?.coverImage, prompt?.status === "published" ? "public" : "private");
  });

const trackSchema = z.object({ event: z.enum(["view", "copy", "download", "share"]) });

/**
 * Counts each event once per visitor and prompt per hour, so refreshing doesn't move the ranking.
 * What creators earn by is kept apart and needs a signed-in person.
 */
export const apiPromptTrack = (req: Request, idParam: string, body: unknown) =>
  handle("Failed to record event", async () => {
    const id = requireId(idParam);
    const { event } = parseBody(trackSchema, body);
    if (await withinLimit(`track:${clientIp(req)}:${id}:${event}`, 1, 3600)) {
      await storage.trackEngagement(id, event);
    }
    const userId = await getOptionalUserId();
    if (userId) await storage.engage(userId, [id], event);
    return json({ ok: true });
  });

export const apiCommentsList = (idParam: string) =>
  handle("Failed to load comments", async () => {
    const id = requireId(idParam);
    if (!(await storage.getReadablePrompt(id, await getOptionalUserId()))) throw notFound();
    return json(await storage.getCommentsByPromptId(id));
  });

async function findCreator(slug: string) {
  const user = await storage.getPublicUser(slug);
  if (!user) throw new HttpError(404, "Creator not found");
  if (!user.handle) after(() => ensureHandle(user).catch((err) => console.error("Handle not assigned:", err)));
  return user;
}

export const apiUserProfile = (slug: string) =>
  handle("Failed to load creator", async () => {
    const user = await findCreator(slug);
    return json({ ...user, ...(await storage.getUserStats(user.id)) });
  });

export const apiUserPrompts = (slug: string) =>
  handle("Failed to load prompts", async () =>
    json(await storage.getPromptsByUserId((await findCreator(slug)).id))
  );

export const apiUserAvatar = (id: string) =>
  handle("Failed to load avatar", async () =>
    dataUrlImage((await storage.getUserById(id))?.profileImageUrl, "public")
  );
