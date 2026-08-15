import { readJson } from "@/server/http";
import { apiCollectionsDelete, apiCollectionsPatch } from "@/server/routes/authed-api";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Context) {
  const { id } = await params;
  return apiCollectionsPatch(id, await readJson(req));
}

export async function DELETE(_req: Request, { params }: Context) {
  const { id } = await params;
  return apiCollectionsDelete(id);
}
