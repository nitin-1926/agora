import { readJson } from "@/server/http";
import { apiRegister } from "@/server/routes/auth-api";

export async function POST(req: Request) {
  return apiRegister(req, await readJson(req));
}
