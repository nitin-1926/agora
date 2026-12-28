import { apiCollectionItemDelete } from "@/server/routes/authed-api";

type Context = { params: Promise<{ id: string; promptId: string }> };

export async function DELETE(_req: Request, { params }: Context) {
  const { id, promptId } = await params;
  return apiCollectionItemDelete(id, promptId);
}
