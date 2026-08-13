import { readJson } from "@/server/http";
import { apiCollectionsCreate, apiCollectionsList } from "@/server/routes/authed-api";

export function GET(req: Request) {
  return apiCollectionsList(req);
}

export async function POST(req: Request) {
  return apiCollectionsCreate(await readJson(req));
}
