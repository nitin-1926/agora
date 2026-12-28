import { apiKeyDelete } from "@/server/routes/authed-api";

export async function DELETE(_req: Request, { params }: { params: Promise<{ provider: string }> }) {
  return apiKeyDelete((await params).provider);
}
