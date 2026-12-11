import { useEffect, useState } from "react";
import { isFirebaseConfigured, subscribeAuthState, type User } from "../lib/authService";

interface AuthState {
  /** null = signed out (Guest). */
  user: User | null;
  /** True only for the brief moment before Firebase's first auth check
   * resolves (it still runs even when unconfigured, resolving to null
   * immediately) -- lets the account badge avoid a flash of "Guest" right
   * before a previous session is silently restored. */
  loading: boolean;
  /** Whether Firebase is set up at all (see lib/firebase.ts). The account
   * badge uses this to explain why signing in isn't doing anything yet,
   * rather than silently failing. */
  configured: boolean;
}

export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>({
    user: null,
    loading: true,
    configured: isFirebaseConfigured,
  });

  useEffect(() => {
    return subscribeAuthState((user) => {
      setState({ user, loading: false, configured: isFirebaseConfigured });
    });
  }, []);

  return state;
}
