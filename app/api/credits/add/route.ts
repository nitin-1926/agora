import { readJson } from "@/server/http";
import { apiCreditsAdd } from "@/server/routes/authed-api";

export async function POST(req: Request) {
  return apiCreditsAdd(await readJson(req));
}
