import type { Match, MatchMap, Profile, Scope, StatRow, TeamData } from "./types";
import { aggregate, roundsOf, statsInScope, weightOf, type Index, type PlayerAgg } from "./stats";

/**
 * Havoc Rating for one player on one map: (Kills + 0.5 x Assists) / Deaths.
 * If deaths is 0 it is treated as 1.
 */
export const havocOf = (s: Pick<StatRow, "kills" | "deaths" | "assists">) => (s.kills + 0.5 * s.assists) / Math.max(1, s.deaths);

export interface Havoc {
  raw: number | null;
  weighted: number | null;
}

/**
 * Overall Havoc Rating across a set of stat rows.
 * Raw = average of per-map ratings, weighted by rounds played.
 * Weighted = same average, but each map's rating is multiplied by the opposing team's tier multiplier first.
 */
export function havocAgg(data: TeamData, idx: Index, rows: StatRow[]): Havoc {
  const items: { rating: number; mult: number; rounds: number }[] = [];
  for (const s of rows) {
    const mm = idx.matchMapById.get(s.matchMapId);
    const m = mm && idx.matchById.get(mm.matchId);
    if (!mm || !m) continue;
    items.push({ rating: havocOf(s), mult: weightOf(data, m), rounds: roundsOf(mm) });
  }
  if (!items.length) return { raw: null, weighted: null };
  const positive = items.filter((i) => i.rounds > 0).map((i) => i.rounds);
  const fallback = positive.length ? positive.reduce((a, b) => a + b, 0) / positive.length : 1;
  let sw = 0, sr = 0, sm = 0;
  for (const i of items) {
    const w = i.rounds > 0 ? i.rounds : fallback;
    sw += w;
    sr += w * i.rating;
    sm += w * i.rating * i.mult;
  }
  return { raw: sr / sw, weighted: sm / sw };
}

export interface DateRange {
  from?: string; // yyyy-mm-dd
  to?: string; // yyyy-mm-dd
}

/** Stat rows within a match-type scope and optional date range (cancelled matches are excluded). */
export function rowsFor(data: TeamData, idx: Index, scope: Scope, range: DateRange = {}, profileId?: number): StatRow[] {
  const fromT = range.from ? new Date(`${range.from}T00:00:00`).getTime() : -Infinity;
  const toT = range.to ? new Date(`${range.to}T23:59:59.999`).getTime() : Infinity;
  return statsInScope(data, idx, scope, profileId).filter((s) => {
    const mm = idx.matchMapById.get(s.matchMapId);
    const m = mm && idx.matchById.get(mm.matchId);
    const t = m ? +new Date(m.scheduledAt) : 0;
    return t >= fromT && t <= toT;
  });
}

export interface BoardRow {
  profile: Profile;
  agg: PlayerAgg;
  havoc: Havoc;
}

export function board(data: TeamData, idx: Index, scope: Scope, range: DateRange = {}): BoardRow[] {
  const byPlayer = new Map<number, StatRow[]>();
  for (const s of rowsFor(data, idx, scope, range)) {
    const list = byPlayer.get(s.profileId) ?? [];
    list.push(s);
    byPlayer.set(s.profileId, list);
  }
  const out: BoardRow[] = [];
  for (const [pid, rows] of byPlayer) {
    const profile = idx.profileById.get(pid);
    if (!profile) continue;
    out.push({ profile, agg: aggregate(data, idx, rows), havoc: havocAgg(data, idx, rows) });
  }
  return out;
}

/** Havoc Rating per match for one player's rows, oldest first. */
export function havocByMatch(data: TeamData, idx: Index, rows: StatRow[]) {
  const byMatch = new Map<number, StatRow[]>();
  for (const s of rows) {
    const mm = idx.matchMapById.get(s.matchMapId);
    if (!mm) continue;
    const list = byMatch.get(mm.matchId) ?? [];
    list.push(s);
    byMatch.set(mm.matchId, list);
  }
  const out: { match: Match; havoc: Havoc }[] = [];
  for (const [id, list] of byMatch) {
    const match = idx.matchById.get(id);
    if (match) out.push({ match, havoc: havocAgg(data, idx, list) });
  }
  return out.sort((a, b) => +new Date(a.match.scheduledAt) - +new Date(b.match.scheduledAt));
}

/** Havoc Rating per map name for one player's rows. */
export function havocByMap(data: TeamData, idx: Index, rows: StatRow[]) {
  const byMap = new Map<number, StatRow[]>();
  for (const s of rows) {
    const mm = idx.matchMapById.get(s.matchMapId);
    if (!mm) continue;
    const list = byMap.get(mm.mapId) ?? [];
    list.push(s);
    byMap.set(mm.mapId, list);
  }
  return [...byMap.entries()].map(([mapId, list]) => ({
    mapId,
    name: idx.mapById.get(mapId)?.name ?? "Unknown map",
    played: list.length,
    havoc: havocAgg(data, idx, list),
  }));
}

/** Core players first, then subs, each alphabetical by in-game name. */
export function rosterSort(list: Profile[]) {
  return [...list].sort(
    (a, b) =>
      (a.rosterRole === b.rosterRole ? 0 : a.rosterRole === "core" ? -1 : 1) ||
      (a.ign || a.displayName).localeCompare(b.ign || b.displayName),
  );
}

export const isUpcoming = (m: Match, now = Date.now()) => m.status === "scheduled" && +new Date(m.scheduledAt) > now;

export const mapsOf = (idx: Index, m: Match): MatchMap[] => idx.mapsByMatch.get(m.id) ?? [];
