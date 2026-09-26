import { apiPayoutsList } from "@/server/routes/authed-api";

export function GET() {
  return apiPayoutsList();
}
