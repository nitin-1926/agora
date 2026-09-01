import type { Metadata } from "next";
import { cache } from "react";
import { displayName, profileHref } from "@/lib/display";
import { storage } from "@/server/storage";

type Props = { params: Promise<{ id: string }> };

const load = cache(async (param: string) => {
  const user = await storage.getPublicUser(decodeURIComponent(param));
  return user && { ...user, ...(await storage.getUserStats(user.id)) };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const user = await load((await params).id);
  if (!user) return { title: "Creator not found" };
  const title = displayName(user);
  const description = user.bio || `Prompts published by ${title} on Agora`;
  return {
    title,
    description,
    alternates: { canonical: profileHref(user) },
    openGraph: { type: "profile", siteName: "Agora", title, description },
  };
}