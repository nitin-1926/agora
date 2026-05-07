import { readJson } from "@/server/http";
import { apiResetPassword } from "@/server/routes/auth-api";

export async function POST(req: Request) {
  return apiResetPassword(req, await readJson(req));
}
