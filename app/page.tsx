import { Prefetch } from "@/components/prefetch";
import LandingPage from "@/screens/landing";
import { storage } from "@/server/storage";
import { getViewer } from "@/server/viewer";
import ExplorePage from "./explore/page";

export default async function Page() {
  // The library is home for anyone logged in.
  if (await getViewer().catch(() => null)) return <ExplorePage searchParams={Promise.resolve({})} />;
  const lineage = await storage.getShowcaseLineage().catch((err) => {
    console.error("Showcase failed:", err);
    return [];
  });
  return (
    <Prefetch
      queries={[
        [["/api/feed", { limit: 6 }], () => storage.listPrompts({ limit: 6 })],
        [["/api/creators/top"], () => storage.getTopCreators()],
      ]}
    >
      <LandingPage lineage={lineage} />
    </Prefetch>
  );
}
