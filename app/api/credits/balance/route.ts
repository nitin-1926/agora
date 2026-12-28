import { apiCreditsBalance } from "@/server/routes/authed-api";

export function GET() {
  return apiCreditsBalance();
}
