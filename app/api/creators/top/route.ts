import { apiCreatorsTop } from "@/server/routes/public-api";

export const dynamic = "force-dynamic";

export function GET() {
  return apiCreatorsTop();
}
