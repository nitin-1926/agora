import type { Metadata } from "next";
import { Prefetch } from "@/components/prefetch";
import RunScreen from "@/screens/run";
import { allModels } from "@/server/playground";
import { storage } from "@/server/storage";
import { listKeys } from "@/server/user-keys";
import { requireViewer } from "@/server/viewer";

export const metadata: Metadata = { title: "Playground", robots: { index: false } };

const toId = (value: string | undefined) => (value && /^\d{1,9}$/.test(value) ? Number(value) : 0);

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ promptId?: string; collectionId?: string }>;
}) {
  const params = await searchParams;
  const promptId = toId(params.promptId);
  const collectionId = toId(params.collectionId);
  const viewer = await requireViewer(
    promptId ? `/run?promptId=${promptId}` : collectionId ? `/run?collectionId=${collectionId}` : "/run"
  );
  const [prompt, collection] = await Promise.all([
    promptId ? storage.getReadablePrompt(promptId, viewer.id) : undefined,
    collectionId ? storage.getCollectionById(collectionId) : undefined,
  ]);

  return (
    <Prefetch
      queries={[
        [["/api/models"], async () => allModels()],
        [["/api/keys"], () => listKeys(viewer.id)],
      ]}
    >
      <RunScreen
        key={`${promptId}:${collectionId}`}
        prompt={prompt && { id: prompt.id, title: prompt.title }}
        collection={collection?.userId === viewer.id ? { id: collection.id, name: collection.name } : undefined}
      />
    </Prefetch>
  );
}
