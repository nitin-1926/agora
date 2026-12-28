import type { Metadata } from "next";
import { Prefetch } from "@/components/prefetch";
import { PAGE_SIZE, readFilters } from "@/lib/filters";
import ExploreScreen from "@/screens/explore";
import { storage } from "@/server/storage";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { q, tag } = readFilters(await searchParams);
  return {
    title: tag ? `Prompts tagged ${tag}` : q ? `Search: ${q}` : "Explore",
    robots: q ? { index: false } : undefined,
  };
}

export default async function ExplorePage({ searchParams }: Props) {
  const filters = readFilters(await searchParams);
  return (
    <Prefetch
      queries={[
        [
          ["/api/feed/pages", filters],
          async () => ({ pages: [await storage.listPrompts({ ...filters, limit: PAGE_SIZE })], pageParams: [0] }),
        ],
        [["/api/tags"], () => storage.getTags()],
        [["/api/creators/top"], () => storage.getTopCreators()],
      ]}
    >
      <ExploreScreen filters={filters} />
    </Prefetch>
  );
}
