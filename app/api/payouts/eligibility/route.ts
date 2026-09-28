import { apiPayoutsEligibility } from "@/server/routes/authed-api";

export function GET() {
  return apiPayoutsEligibility();
}
