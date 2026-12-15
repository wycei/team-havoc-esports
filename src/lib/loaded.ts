import { useData } from "./data";

/** For components that render inside <DataGate>: team data is guaranteed to be loaded. */
export function useLoaded() {
  const { data, idx } = useData();
  if (!data || !idx) throw new Error("Team data isn't loaded yet.");
  return { data, idx };
}
