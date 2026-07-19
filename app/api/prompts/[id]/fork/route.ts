import { apiPromptFork } from "@/server/routes/authed-api";

type Context = { params: Promise<{ id: string }> };

export async function POST(_req: Request, { params }: Context) {
  const { id } = await params;
  return apiPromptFork(id);
}
