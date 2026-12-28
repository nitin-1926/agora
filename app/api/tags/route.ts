import { apiTags } from "@/server/routes/public-api";

export const dynamic = "force-dynamic";

export function GET() {
  return apiTags();
}
