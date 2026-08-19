import type { Metadata } from "next";
import { cache } from "react";
import { getOptionalUserId } from "@/lib/get-session";
import { storage } from "@/server/storage";

type Props = { params: Promise<{ id: string }> };

const load = cache(async (param: string) => {
  const id = /^\d{1,9}$/.test(param) ? Number(param) : 0;
  return id ? storage.getPromptDetail(id, await getOptionalUserId()) : undefined;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const prompt = await load((await params).id);
  if (!prompt) return { title: "Prompt not found" };
  const description = prompt.description || `${prompt.title}, an AI prompt on Agora`;
  return {
    title: prompt.title,
    description,
    alternates: { canonical: `/p/${prompt.id}` },
    openGraph: { type: "article", siteName: "Agora", title: prompt.title, description },
    robots: prompt.status === "published" ? undefined : { index: false },
  };
}