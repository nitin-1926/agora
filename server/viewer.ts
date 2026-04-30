import { cache } from "react";
import type { SelfUser } from "@shared/types";
import { getOptionalUserId } from "@/lib/get-session";
import { ensureHandle } from "./auth-users";
import { storage } from "./storage";

/** The logged-in user, read once per request. */
export const getViewer = cache(async (): Promise<SelfUser | null> => {
  const id = await getOptionalUserId();
  const user = id ? await storage.getSelf(id) : undefined;
  return user ? { ...user, handle: await ensureHandle(user) } : null;
});