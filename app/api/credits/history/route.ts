import { apiCreditsHistory } from "@/server/routes/authed-api";

export function GET() {
  return apiCreditsHistory();
}
