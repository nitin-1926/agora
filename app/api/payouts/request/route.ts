import { readJson } from "@/server/http";
import { apiPayoutsRequest } from "@/server/routes/authed-api";

export async function POST(req: Request) {
  return apiPayoutsRequest(await readJson(req));
}
