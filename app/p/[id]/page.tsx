import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Prefetch } from "@/components/prefetch";
import { getOptionalUserId } from "@/lib/get-session";
import DetailPage from "@/screens/detail";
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

export default async function Page({ params }: Props) {
  const prompt = await load((await params).id);
  if (!prompt) notFound();
  return (
    <Prefetch
      queries={[
        [[`/api/prompts/${prompt.id}`], async () => prompt],
        [[`/api/prompts/${prompt.id}/comments`], () => storage.getCommentsByPromptId(prompt.id)],
      ]}
    >
      <DetailPage id={prompt.id} />
    </Prefetch>
  );
}
