import { readJson } from "@/server/http";
import { apiSendCode } from "@/server/routes/auth-api";

export async function POST(req: Request) {
  return apiSendCode(req, await readJson(req));
}
