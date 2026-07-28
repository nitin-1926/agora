import { readJson } from "@/server/http";
import { apiCommentCreate } from "@/server/routes/authed-api";
import { apiCommentsList } from "@/server/routes/public-api";

type Context = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Context) {
  return apiCommentsList((await params).id);
}

export async function POST(req: Request, { params }: Context) {
  return apiCommentCreate((await params).id, await readJson(req));
}
