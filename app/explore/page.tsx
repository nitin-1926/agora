import type { Metadata } from "next";
import { readFilters } from "@/lib/filters";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { q, tag } = readFilters(await searchParams);
  return {
    title: tag ? `Prompts tagged ${tag}` : q ? `Search: ${q}` : "Explore",
    robots: q ? { index: false } : undefined,
  };
}