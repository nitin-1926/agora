import { apiRunsList } from "@/server/routes/authed-api";

export function GET(req: Request) {
  return apiRunsList(req);
}
