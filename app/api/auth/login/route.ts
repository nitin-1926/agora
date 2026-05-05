import { readJson } from "@/server/http";
import { apiLogin } from "@/server/routes/auth-api";

export async function POST(req: Request) {
  return apiLogin(req, await readJson(req));
}
