import { readJson } from "@/server/http";
import { apiProfileUpdate } from "@/server/routes/authed-api";

export async function PATCH(req: Request) {
  return apiProfileUpdate(await readJson(req));
}
