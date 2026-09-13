import { notFound } from "next/navigation";
import { byline, plainText, typeLabel } from "@/lib/display";
import { shareImage, shareImageSize } from "@/lib/share-image";
import { storage } from "@/server/storage";

export const alt = "Prompt on Agora";
export const size = shareImageSize;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const prompt = /^\d{1,9}$/.test(id) ? await storage.getPromptDetail(Number(id)) : undefined;
  if (!prompt) notFound();
  return shareImage({
    title: prompt.title,
    footer: `${typeLabel(prompt.type)} by ${byline(prompt.author)}`,
    inscription: plainText(prompt.content.slice(0, 400)),
  });
}
