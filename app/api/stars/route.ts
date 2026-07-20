import { apiStars } from "@/server/routes/authed-api";

export function GET() {
  return apiStars();
}
