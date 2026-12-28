import { readJson } from "@/server/http";
import { apiVerifyEmail } from "@/server/routes/auth-api";

export async function POST(req: Request) {
  return apiVerifyEmail(req, await readJson(req));
}
