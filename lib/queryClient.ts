import { QueryClient, isServer, type QueryKey } from "@tanstack/react-query";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly data: Record<string, unknown> = {}
  ) {
    super(message);
  }
}

export async function toApiError(res: Response): Promise<ApiError> {
  const data = await res.json().catch(() => ({}));
  return new ApiError(res.status, data.message || "Something went wrong. Try again in a moment.", data);
}

export async function apiRequest<T = unknown>(method: string, url: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: body === undefined ? {} : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Couldn't reach Agora. Check your connection and try again.");
  }
  if (!res.ok) throw await toApiError(res);
  return res.json();
}

/** Query keys are `[path]` or `[path, params]`. */
export function keyToUrl([path, params]: QueryKey): string {
  const query = new URLSearchParams(
    Object.entries((params as Record<string, string | number | undefined>) ?? {})
      .filter(([, value]) => value !== undefined && value !== "")
      .map(([name, value]) => [name, String(value)])
  ).toString();
  return query ? `${path}?${query}` : String(path);
}

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        queryFn: ({ queryKey }) => apiRequest("GET", keyToUrl(queryKey)),
        staleTime: 60_000,
        refetchOnWindowFocus: false,
        retry: (failures, error) => failures < 1 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
      },
    },
  });
}

let browserClient: QueryClient | undefined;

/** One client per request on the server, so visitors never share a cache. */
export function getQueryClient(): QueryClient {
  if (isServer) return makeQueryClient();
  return (browserClient ??= makeQueryClient());
}

/** Refetches every query whose path starts with one of these. */
export function refresh(...prefixes: string[]) {
  return getQueryClient().invalidateQueries({
    predicate: ({ queryKey: [path] }) => prefixes.some((prefix) => String(path).startsWith(prefix)),
  });
}

/** Everything a changed prompt can show up in. */
export const refreshPrompts = () =>
  refresh("/api/prompts", "/api/feed", "/api/tags", "/api/dashboard", "/api/users", "/api/creators", "/api/collections");
