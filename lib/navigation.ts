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

/** A sign-in page's address, carrying the email and where to go afterwards. */
export function authHref(page: "/login" | "/register" | "/verify-email" | "/reset-password", carry: { email?: string; returnTo?: string }) {
  const query = new URLSearchParams();
  if (carry.email) query.set("email", carry.email);
  if (carry.returnTo && carry.returnTo !== "/") query.set("returnTo", carry.returnTo);
  return query.size ? `${page}?${query}` : page;
}
