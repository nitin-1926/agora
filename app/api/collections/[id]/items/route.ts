import { readJson } from "@/server/http";
import { apiCollectionItemsGet, apiCollectionItemsPost } from "@/server/routes/authed-api";

type Context = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Context) {
  const { id } = await params;
  return apiCollectionItemsGet(id);
}

export async function POST(req: Request, { params }: Context) {
  const { id } = await params;
  return apiCollectionItemsPost(id, await readJson(req));
}
