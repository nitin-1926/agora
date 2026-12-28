import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CreateScreen from "@/screens/create";
import { storage } from "@/server/storage";
import { requireViewer } from "@/server/viewer";

export const metadata: Metadata = { title: "Write a prompt", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const { edit } = await searchParams;
  const viewer = await requireViewer(edit ? `/create?edit=${encodeURIComponent(edit)}` : "/create");
  if (!edit) return <CreateScreen key="new" />;

  const prompt = /^\d{1,9}$/.test(edit) ? await storage.getPromptDetail(Number(edit), viewer.id) : undefined;
  if (prompt?.userId !== viewer.id) notFound();
  return <CreateScreen key={prompt.id} initial={prompt} />;
}
