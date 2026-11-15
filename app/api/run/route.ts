import { readJson } from "@/server/http";
import { apiRun } from "@/server/routes/stream-api";

export const maxDuration = 300;

export async function POST(req: Request) {
  return apiRun(await readJson(req));
}
