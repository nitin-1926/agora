import { apiCommentDelete } from "@/server/routes/authed-api";

type Context = { params: Promise<{ id: string }> };

export async function DELETE(_req: Request, { params }: Context) {
  const { id } = await params;
  return apiCommentDelete(id);
}
