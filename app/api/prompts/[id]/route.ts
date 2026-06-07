import { apiPromptDelete } from "@/server/routes/authed-api";
import { apiPromptGet } from "@/server/routes/public-api";

type Context = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Context) {
  return apiPromptGet((await params).id);
}

export async function DELETE(_req: Request, { params }: Context) {
  return apiPromptDelete((await params).id);
}