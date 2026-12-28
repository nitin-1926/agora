import { useQuery } from "@tanstack/react-query";
import type { SelfUser } from "@shared/types";
import { ApiError, apiRequest } from "@/lib/queryClient";

export function useAuth() {
  const { data: user = null, isPending } = useQuery<SelfUser | null>({
    queryKey: ["/api/auth/user"],
    queryFn: () =>
      apiRequest<SelfUser>("GET", "/api/auth/user").catch((err) => {
        if (err instanceof ApiError && err.status === 401) return null;
        throw err;
      }),
    staleTime: 5 * 60_000,
  });
  return { user, isAuthenticated: !!user, isLoading: isPending };
}

/** Signing in or out loads the page afresh, so nothing cached for the previous person survives. */
export async function logout() {
  await apiRequest("POST", "/api/auth/logout");
  window.location.assign("/");
}
