import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";
import { storage } from "@/server/storage";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const at = (path: string) => new URL(path, siteUrl()).href;
  const prompts = await storage.listPublishedIds();
  return [
    { url: at("/") },
    { url: at("/explore") },
    ...prompts.map(({ id, updatedAt }) => ({ url: at(`/p/${id}`), lastModified: updatedAt })),
  ];
}
