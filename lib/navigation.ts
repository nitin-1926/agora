/** A path on this site, or "/" for anything that would leave it. */
export function safeReturnTo(target: string | null | undefined): string {
  if (!target?.startsWith("/")) return "/";
  const base = "http://agora.invalid";
  try {
    const url = new URL(target, base);
    return url.origin === base ? url.pathname + url.search + url.hash : "/";
  } catch {
    return "/";
  }
}

export function loginHref(returnTo: string): string {
  return returnTo === "/" ? "/login" : `/login?returnTo=${encodeURIComponent(returnTo)}`;
}