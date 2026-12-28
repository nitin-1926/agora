import { apiDashboardPrompts } from "@/server/routes/authed-api";

export function GET() {
  return apiDashboardPrompts();
}
