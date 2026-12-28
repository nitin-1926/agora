import { apiLogout } from "@/server/routes/auth-api";

export function POST() {
  return apiLogout();
}
