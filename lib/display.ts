import type { Author } from "@shared/types";

type Person = Partial<Author> | null | undefined;

export const initials = (user: Person) =>
  `${user?.firstName?.[0] ?? ""}${user?.lastName?.[0] ?? ""}`.toUpperCase() || user?.handle?.[0]?.toUpperCase() || "?";