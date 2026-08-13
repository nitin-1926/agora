import { apiCollectionsList } from "@/server/routes/authed-api";

export function GET(req: Request) {
  return apiCollectionsList(req);
}