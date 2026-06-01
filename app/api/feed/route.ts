import { apiFeed } from "@/server/routes/public-api";

export function GET(req: Request) {
  return apiFeed(req);
}
