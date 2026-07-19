import { readJson } from "@/server/http";
import { apiPromptTrack } from "@/server/routes/public-api";

type Context = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Context) {
  const { id } = await params;
  return apiPromptTrack(req, id, await readJson(req));
}
