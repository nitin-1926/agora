import { redirect } from "next/navigation";
import { cache } from "react";
import type { SelfUser } from "@shared/types";
import { getOptionalUserId } from "@/lib/get-session";
import { loginHref } from "@/lib/navigation";
import { ensureHandle } from "./auth-users";
import { storage } from "./storage";

/** The logged-in user, read once per request. */
export const getViewer = cache(async (): Promise<SelfUser | null> => {
  const id = await getOptionalUserId();
  const user = id ? await storage.getSelf(id) : undefined;
  return user ? { ...user, handle: await ensureHandle(user) } : null;
});

/** For pages that need an account: sends visitors to log in, then back here. */
export async function requireViewer(returnTo: string): Promise<SelfUser> {
  return (await getViewer()) ?? redirect(loginHref(returnTo));
}
