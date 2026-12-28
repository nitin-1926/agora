import { apiAuthUser } from "@/server/routes/auth-api";

export const dynamic = "force-dynamic";

export function GET() {
  return apiAuthUser();
}
