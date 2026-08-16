import { apiCollectionItemsGet } from "@/server/routes/authed-api";

type Context = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Context) {
  const { id } = await params;
  return apiCollectionItemsGet(id);
}