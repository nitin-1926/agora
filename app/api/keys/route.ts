import { apiKeysList } from "@/server/routes/authed-api";

export function GET() {
  return apiKeysList();
}