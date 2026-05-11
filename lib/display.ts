import type { Author } from "@shared/types";

type Person = Partial<Author> | null | undefined;

export const displayName = (user: Person) =>
  [user?.firstName, user?.lastName].filter(Boolean).join(" ") || (user?.handle ? `@${user.handle}` : "Unnamed creator");

export const initials = (user: Person) =>
  `${user?.firstName?.[0] ?? ""}${user?.lastName?.[0] ?? ""}`.toUpperCase() || user?.handle?.[0]?.toUpperCase() || "?";

export const profileHref = (user: Pick<Author, "id" | "handle">) => `/u/${user.handle ?? user.id}`;
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const full = new Intl.NumberFormat("en-US");
export const formatCount = (n: number) => (n < 10_000 ? full.format(n) : compact.format(n));