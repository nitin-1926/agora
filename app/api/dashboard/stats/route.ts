import { apiDashboardStats } from "@/server/routes/authed-api";

export function GET() {
  return apiDashboardStats();
}
