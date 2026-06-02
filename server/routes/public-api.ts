import { HttpError, handle, json, parsePage } from "../http";
import { storage } from "../storage";

const notFound = () => new HttpError(404, "Not found");

export const apiFeed = (req: Request) =>
  handle("Failed to load prompts", async () => {
    const { searchParams } = new URL(req.url);
    const text = (name: string) => searchParams.get(name)?.trim().slice(0, 200) || undefined;
    return json(
      await storage.listPrompts({
        q: text("q"),
        type: text("type"),
        sort: text("sort"),
        tag: text("tag"),
        ...parsePage(searchParams),
      })
    );
  });