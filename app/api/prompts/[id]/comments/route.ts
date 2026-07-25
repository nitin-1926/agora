import { apiCommentsList } from "@/server/routes/public-api";

type Context = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Context) {
  return apiCommentsList((await params).id);
}