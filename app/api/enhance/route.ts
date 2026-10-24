import { readJson } from "@/server/http";
import { apiEnhance } from "@/server/routes/stream-api";

export const maxDuration = 300;

export async function POST(req: Request) {
  return apiEnhance(await readJson(req));
}
