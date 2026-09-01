import { readJson } from "@/server/http";
import { apiStarAll } from "@/server/routes/authed-api";

type Context = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Context) {
  const { id } = await params;
  return apiStarAll(id, await readJson(req));
}
