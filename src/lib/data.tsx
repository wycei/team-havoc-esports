import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "./api";
import { indexData, type Index } from "./stats";
import type { TeamData } from "./types";

interface DataCtx {
  data: TeamData | null;
  idx: Index | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const Ctx = createContext<DataCtx | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<TeamData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const d = await api<TeamData>("/api/data");
      setData(d);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const idx = useMemo(() => (data ? indexData(data) : null), [data]);
  return <Ctx.Provider value={{ data, idx, loading, error, refresh }}>{children}</Ctx.Provider>;
}

export function useData() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useData outside DataProvider");
  return c;
}

/** For pages: returns loaded data or null while loading/error (render <DataGate/> for those). */
export function useTeam() {
  const { data, idx } = useData();
  return data && idx ? { data, idx } : null;
}
