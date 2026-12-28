import { readJson } from "@/server/http";
import { apiKeySave, apiKeysList } from "@/server/routes/authed-api";

export function GET() {
  return apiKeysList();
}

export async function PUT(req: Request) {
  return apiKeySave(await readJson(req));
}
