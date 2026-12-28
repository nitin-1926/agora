import { readJson } from "@/server/http";
import { apiPromptCreate } from "@/server/routes/authed-api";

export async function POST(req: Request) {
  return apiPromptCreate(await readJson(req));
}
