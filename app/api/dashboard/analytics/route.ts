import { apiDashboardAnalytics } from "@/server/routes/authed-api";

export function GET() {
  return apiDashboardAnalytics();
}
