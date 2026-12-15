import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AUTH_EVENTS, getUser, handleAuthCallback, logout as idLogout, onAuthChange } from "@netlify/identity";
import { api, ApiError } from "./api";
import type { Profile } from "./types";

type AuthState =
  | { status: "loading" }
  | { status: "anon"; notice?: string }
  | { status: "recovery" }
  | { status: "error"; message: string }
  | { status: "ready"; profile: Profile };

interface AuthCtx {
  state: AuthState;
  reload: () => Promise<void>;
  logout: () => Promise<void>;
  setProfile: (p: Profile) => void;
  finishRecovery: () => void;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading" });
  const recovering = useRef(false);

  const reload = useCallback(async () => {
    if (recovering.current) return;
    const user = await getUser();
    if (!user) {
      setState((s) => (s.status === "anon" ? s : { status: "anon" }));
      return;
    }
    try {
      const { profile } = await api<{ profile: Profile }>("/api/me");
      setState({ status: "ready", profile });
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setState({ status: "anon" });
      else setState({ status: "error", message: (e as Error).message });
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await handleAuthCallback();
        if (result?.type === "recovery") {
          recovering.current = true;
          if (!cancelled) setState({ status: "recovery" });
          return;
        }
        if (result?.type === "confirmation") {
          window.history.replaceState(null, "", "/");
        }
      } catch (e) {
        if (!cancelled) setState({ status: "anon", notice: (e as Error).message || "That link is invalid or has expired." });
        return;
      }
      if (!cancelled) await reload();
    })();
    const unsub = onAuthChange((event) => {
      if (event === AUTH_EVENTS.LOGOUT) setState({ status: "anon" });
      if (event === AUTH_EVENTS.LOGIN) void reload();
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [reload]);

  const logout = useCallback(async () => {
    try {
      await idLogout();
    } finally {
      recovering.current = false;
      setState({ status: "anon" });
    }
  }, []);

  const finishRecovery = useCallback(() => {
    recovering.current = false;
    setState({ status: "loading" });
    void reload();
  }, [reload]);

  const setProfile = useCallback((profile: Profile) => setState({ status: "ready", profile }), []);

  return <Ctx.Provider value={{ state, reload, logout, setProfile, finishRecovery }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth outside AuthProvider");
  return c;
}

export function useMe(): Profile {
  const { state } = useAuth();
  if (state.status !== "ready") throw new Error("Not signed in");
  return state.profile;
}
