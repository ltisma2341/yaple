import type { QueryClient } from "@tanstack/react-query";
import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";

import { supabase } from "@/integrations/supabase/client";

import { setSpeedHistory } from "./game/store";

/** Who is signed in. Fed by the one auth listener started in the root route; components only read it. */
export type AuthState = { status: "loading" | "signedOut" | "signedIn"; user: User | null };

const LOADING: AuthState = { status: "loading", user: null };
let state: AuthState = LOADING;
const listeners = new Set<() => void>();

function apply(session: Session | null): void {
  const user = session?.user ?? null;
  if (state.status !== "loading" && state.user?.id === user?.id) return;
  state = { status: user ? "signedIn" : "signedOut", user };
  listeners.forEach((listener) => listener());
}

/** Starts the app's only auth listener. `onIdentityChange` runs when someone signs in, signs out or is updated. */
export function startAuth(onIdentityChange: (event: AuthChangeEvent) => void): () => void {
  void supabase.auth.getSession().then(({ data }) => apply(data.session));
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    apply(session);
    if (event === "SIGNED_OUT") setSpeedHistory([], []);
    if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED")
      onIdentityChange(event);
  });
  return () => data.subscription.unsubscribe();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAuth(): AuthState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => LOADING,
  );
}

/** Signs out and drops everything cached for the account. The caller navigates afterwards. */
export async function signOut(queryClient: QueryClient): Promise<void> {
  await queryClient.cancelQueries();
  queryClient.clear();
  await supabase.auth.signOut();
}
