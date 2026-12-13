import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { useAuth } from "@/lib/auth";
import { getAccountFn } from "@/lib/game.functions";
import { DEFAULT_APPEARANCE } from "@/lib/game/appearance";

export const accountKey = (userId: string | undefined) => ["account", userId] as const;

/** The signed-in player's plan and look, as the server reports them. Guests are never Premium. */
export function useAccount() {
  const auth = useAuth();
  const userId = auth.user?.id;
  const fetchAccount = useServerFn(getAccountFn);
  const query = useQuery({
    queryKey: accountKey(userId),
    queryFn: () => fetchAccount(),
    enabled: userId !== undefined,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
  const data = userId === undefined ? undefined : query.data;
  return {
    userId,
    status: auth.status,
    /** True while the account is still being looked up. */
    loading: auth.status === "loading" || (userId !== undefined && query.isPending),
    failed: query.isError,
    retry: () => void query.refetch(),
    premium: data?.premium ?? false,
    appearance: data?.appearance ?? DEFAULT_APPEARANCE,
    displayName: data?.displayName ?? null,
  };
}
