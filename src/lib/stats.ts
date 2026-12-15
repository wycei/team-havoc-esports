import type { Match, MatchMap, Profile, Scope, StatRow, TeamData } from "./types";

export type Result = "W" | "L" | "D";

export const weightOf = (data: TeamData, match: Match) => data.tiers[match.tier] ?? 1;

export const isPlayed = (mm: MatchMap) => mm.roundsWon !== null && mm.roundsLost !== null;

export function mapResult(mm: MatchMap): Result | null {
  if (!isPlayed(mm)) return null;
  if (mm.roundsWon! > mm.roundsLost!) return "W";
  if (mm.roundsWon! < mm.roundsLost!) return "L";
  return "D";
}

export const inScope = (m: Match, scope: Scope) => scope === "all" || m.kind === scope;

/** Index helpers, built once per data load. */
export function indexData(data: TeamData) {
  const mapsByMatch = new Map<number, MatchMap[]>();
  for (const mm of data.matchMaps) {
    const list = mapsByMatch.get(mm.matchId) ?? [];
    list.push(mm);
    mapsByMatch.set(mm.matchId, list);
  }
  for (const list of mapsByMatch.values()) list.sort((a, b) => a.position - b.position);
  const matchById = new Map(data.matches.map((m) => [m.id, m]));
  const matchMapById = new Map(data.matchMaps.map((mm) => [mm.id, mm]));
  const mapById = new Map(data.maps.map((m) => [m.id, m]));
  const opponentById = new Map(data.opponents.map((o) => [o.id, o]));
  const profileById = new Map(data.profiles.map((p) => [p.id, p]));
  const statsByMatchMap = new Map<number, StatRow[]>();
  for (const s of data.stats) {
    const list = statsByMatchMap.get(s.matchMapId) ?? [];
    list.push(s);
    statsByMatchMap.set(s.matchMapId, list);
  }
  return { mapsByMatch, matchById, matchMapById, mapById, opponentById, profileById, statsByMatchMap };
}
export type Index = ReturnType<typeof indexData>;

export interface MatchSummary {
  mapsWon: number;
  mapsLost: number;
  mapsDrawn: number;
  roundsWon: number;
  roundsLost: number;
  played: number;
  result: Result | null;
}

/** The overall result of a scrim/gameday, derived from its map results. */
export function summarizeMatch(maps: MatchMap[]): MatchSummary {
  const s: MatchSummary = { mapsWon: 0, mapsLost: 0, mapsDrawn: 0, roundsWon: 0, roundsLost: 0, played: 0, result: null };
  for (const mm of maps) {
    const r = mapResult(mm);
    if (!r) continue;
    s.played++;
    s.roundsWon += mm.roundsWon!;
    s.roundsLost += mm.roundsLost!;
    if (r === "W") s.mapsWon++;
    else if (r === "L") s.mapsLost++;
    else s.mapsDrawn++;
  }
  if (s.played) {
    if (s.mapsWon > s.mapsLost) s.result = "W";
    else if (s.mapsWon < s.mapsLost) s.result = "L";
    else if (s.roundsWon > s.roundsLost) s.result = "W";
    else if (s.roundsWon < s.roundsLost) s.result = "L";
    else s.result = "D";
  }
  return s;
}

export interface TeamSummary {
  matchesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number | null;
  wWinRate: number | null;
  roundsWon: number;
  roundsLost: number;
  roundWinRate: number | null;
  wRoundWinRate: number | null;
}

const ratio = (a: number, b: number) => (b > 0 ? a / b : null);

export function teamSummary(data: TeamData, idx: Index, scope: Scope): TeamSummary {
  let wins = 0, losses = 0, draws = 0, n = 0, wSum = 0, wWins = 0;
  let rw = 0, rl = 0, wRw = 0, wRt = 0;
  for (const m of data.matches) {
    if (!inScope(m, scope) || m.status === "cancelled") continue;
    const s = summarizeMatch(idx.mapsByMatch.get(m.id) ?? []);
    if (!s.result) continue;
    const w = weightOf(data, m);
    n++;
    wSum += w;
    if (s.result === "W") { wins++; wWins += w; }
    else if (s.result === "L") losses++;
    else draws++;
    rw += s.roundsWon;
    rl += s.roundsLost;
    wRw += w * s.roundsWon;
    wRt += w * (s.roundsWon + s.roundsLost);
  }
  return {
    matchesPlayed: n, wins, losses, draws,
    winRate: ratio(wins, n), wWinRate: ratio(wWins, wSum),
    roundsWon: rw, roundsLost: rl,
    roundWinRate: ratio(rw, rw + rl), wRoundWinRate: ratio(wRw, wRt),
  };
}

export interface MapAgg {
  mapId: number;
  name: string;
  played: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number | null;
  wWinRate: number | null;
  roundsWon: number;
  roundsLost: number;
  roundDiff: number;
  roundWinRate: number | null;
  wRoundWinRate: number | null;
  atkWon: number;
  atkLost: number;
  defWon: number;
  defLost: number;
  atkRate: number | null;
  defRate: number | null;
  wAtkRate: number | null;
  wDefRate: number | null;
}

export function mapAnalytics(data: TeamData, idx: Index, scope: Scope): MapAgg[] {
  const acc = new Map<number, MapAgg & { _w: number; _ww: number; _wr: number; _wrt: number; _wa: number; _wat: number; _wd: number; _wdt: number }>();
  for (const mm of data.matchMaps) {
    const m = idx.matchById.get(mm.matchId);
    if (!m || !inScope(m, scope) || m.status === "cancelled") continue;
    const r = mapResult(mm);
    if (!r) continue;
    const w = weightOf(data, m);
    let a = acc.get(mm.mapId);
    if (!a) {
      a = {
        mapId: mm.mapId, name: idx.mapById.get(mm.mapId)?.name ?? "Unknown map",
        played: 0, wins: 0, losses: 0, draws: 0, winRate: null, wWinRate: null,
        roundsWon: 0, roundsLost: 0, roundDiff: 0, roundWinRate: null, wRoundWinRate: null,
        atkWon: 0, atkLost: 0, defWon: 0, defLost: 0, atkRate: null, defRate: null, wAtkRate: null, wDefRate: null,
        _w: 0, _ww: 0, _wr: 0, _wrt: 0, _wa: 0, _wat: 0, _wd: 0, _wdt: 0,
      };
      acc.set(mm.mapId, a);
    }
    a.played++;
    a._w += w;
    if (r === "W") { a.wins++; a._ww += w; } else if (r === "L") a.losses++; else a.draws++;
    a.roundsWon += mm.roundsWon!;
    a.roundsLost += mm.roundsLost!;
    a._wr += w * mm.roundsWon!;
    a._wrt += w * (mm.roundsWon! + mm.roundsLost!);
    if (mm.atkWon !== null && mm.atkLost !== null) {
      a.atkWon += mm.atkWon; a.atkLost += mm.atkLost;
      a._wa += w * mm.atkWon; a._wat += w * (mm.atkWon + mm.atkLost);
    }
    if (mm.defWon !== null && mm.defLost !== null) {
      a.defWon += mm.defWon; a.defLost += mm.defLost;
      a._wd += w * mm.defWon; a._wdt += w * (mm.defWon + mm.defLost);
    }
  }
  return [...acc.values()].map((a) => {
    const { _w, _ww, _wr, _wrt, _wa, _wat, _wd, _wdt, ...rest } = a;
    return {
      ...rest,
      winRate: ratio(a.wins, a.played),
      wWinRate: ratio(_ww, _w),
      roundDiff: a.roundsWon - a.roundsLost,
      roundWinRate: ratio(a.roundsWon, a.roundsWon + a.roundsLost),
      wRoundWinRate: ratio(_wr, _wrt),
      atkRate: ratio(a.atkWon, a.atkWon + a.atkLost),
      defRate: ratio(a.defWon, a.defWon + a.defLost),
      wAtkRate: ratio(_wa, _wat),
      wDefRate: ratio(_wd, _wdt),
    };
  });
}

/** Best/worst ranking: weighted win rate, then round differential. */
export function rankMaps(list: MapAgg[]) {
  return [...list].sort(
    (a, b) => (b.wWinRate ?? -1) - (a.wWinRate ?? -1) || b.roundDiff - a.roundDiff || b.played - a.played,
  );
}

/* ------------------------------------------------------------------ */
/* Player stats: raw and tier-weighted                                  */
/* ------------------------------------------------------------------ */

export interface StatLine {
  maps: number;
  rounds: number;
  kills: number;
  deaths: number;
  assists: number;
  openingKills: number;
  openingDeaths: number;
  plants: number;
  clutches: number;
  kd: number | null;
  kpr: number | null;
  apr: number | null;
  entryPerMap: number | null;
  plantsPerMap: number | null;
  clutchesPerMap: number | null;
  hsPct: number | null;
  kost: number | null;
  plusMinus: number;
}

export interface PlayerAgg {
  raw: StatLine;
  weighted: StatLine;
  weightSum: number;
}

interface Acc {
  maps: number; rounds: number; k: number; d: number; a: number; ok: number; od: number; pl: number; cl: number;
  hs: number; hsN: number; kost: number; kostN: number;
}
const emptyAcc = (): Acc => ({ maps: 0, rounds: 0, k: 0, d: 0, a: 0, ok: 0, od: 0, pl: 0, cl: 0, hs: 0, hsN: 0, kost: 0, kostN: 0 });

function addRow(acc: Acc, s: StatRow, rounds: number, w: number) {
  acc.maps += w;
  acc.rounds += w * rounds;
  acc.k += w * s.kills;
  acc.d += w * s.deaths;
  acc.a += w * s.assists;
  acc.ok += w * s.openingKills;
  acc.od += w * s.openingDeaths;
  acc.pl += w * s.plants;
  acc.cl += w * s.clutches;
  if (s.hsPct !== null) { acc.hs += w * s.hsPct; acc.hsN += w; }
  if (s.kost !== null) { acc.kost += w * s.kost; acc.kostN += w; }
}

function finish(acc: Acc, mapsCount: number): StatLine {
  return {
    maps: mapsCount,
    rounds: acc.rounds,
    kills: acc.k,
    deaths: acc.d,
    assists: acc.a,
    openingKills: acc.ok,
    openingDeaths: acc.od,
    plants: acc.pl,
    clutches: acc.cl,
    kd: acc.d > 0 ? acc.k / acc.d : acc.k > 0 ? acc.k : null,
    kpr: ratio(acc.k, acc.rounds),
    apr: ratio(acc.a, acc.rounds),
    entryPerMap: ratio(acc.ok - acc.od, acc.maps),
    plantsPerMap: ratio(acc.pl, acc.maps),
    clutchesPerMap: ratio(acc.cl, acc.maps),
    hsPct: acc.hsN ? acc.hs / acc.hsN : null,
    kost: acc.kostN ? acc.kost / acc.kostN : null,
    plusMinus: acc.k - acc.d,
  };
}

export function roundsOf(mm: MatchMap | undefined) {
  return mm && isPlayed(mm) ? mm.roundsWon! + mm.roundsLost! : 0;
}

/** Aggregate a set of stat rows into raw and tier-weighted lines. */
export function aggregate(data: TeamData, idx: Index, rows: StatRow[]): PlayerAgg {
  const raw = emptyAcc();
  const wtd = emptyAcc();
  let count = 0;
  let wSum = 0;
  for (const s of rows) {
    const mm = idx.matchMapById.get(s.matchMapId);
    const m = mm && idx.matchById.get(mm.matchId);
    if (!mm || !m) continue;
    const w = weightOf(data, m);
    const rounds = roundsOf(mm);
    addRow(raw, s, rounds, 1);
    addRow(wtd, s, rounds, w);
    count++;
    wSum += w;
  }
  const weighted = finish(wtd, count);
  return { raw: finish(raw, count), weighted, weightSum: wSum };
}

export function statsInScope(data: TeamData, idx: Index, scope: Scope, profileId?: number) {
  return data.stats.filter((s) => {
    if (profileId !== undefined && s.profileId !== profileId) return false;
    const mm = idx.matchMapById.get(s.matchMapId);
    const m = mm && idx.matchById.get(mm.matchId);
    return !!m && inScope(m, scope) && m.status !== "cancelled";
  });
}

export interface LeaderRow {
  profile: Profile;
  agg: PlayerAgg;
}

export function leaderboard(data: TeamData, idx: Index, scope: Scope): LeaderRow[] {
  const byPlayer = new Map<number, StatRow[]>();
  for (const s of statsInScope(data, idx, scope)) {
    const list = byPlayer.get(s.profileId) ?? [];
    list.push(s);
    byPlayer.set(s.profileId, list);
  }
  const out: LeaderRow[] = [];
  for (const [pid, rows] of byPlayer) {
    const profile = idx.profileById.get(pid);
    if (!profile) continue;
    out.push({ profile, agg: aggregate(data, idx, rows) });
  }
  return out;
}

/** Per-match timeline for a player: per-match values plus cumulative raw and weighted K/D. */
export function playerTimeline(data: TeamData, idx: Index, rows: StatRow[]) {
  const byMatch = new Map<number, StatRow[]>();
  for (const s of rows) {
    const mm = idx.matchMapById.get(s.matchMapId);
    if (!mm) continue;
    const list = byMatch.get(mm.matchId) ?? [];
    list.push(s);
    byMatch.set(mm.matchId, list);
  }
  const matchesSorted = [...byMatch.keys()]
    .map((id) => idx.matchById.get(id)!)
    .filter(Boolean)
    .sort((a, b) => +new Date(a.scheduledAt) - +new Date(b.scheduledAt));
  let ck = 0, cd = 0, wk = 0, wd = 0;
  return matchesSorted.map((m) => {
    const list = byMatch.get(m.id)!;
    const w = weightOf(data, m);
    const k = list.reduce((t, s) => t + s.kills, 0);
    const d = list.reduce((t, s) => t + s.deaths, 0);
    const kostRows = list.filter((s) => s.kost !== null);
    ck += k; cd += d; wk += w * k; wd += w * d;
    return {
      match: m,
      date: m.scheduledAt,
      kd: d ? k / d : k,
      kost: kostRows.length ? kostRows.reduce((t, s) => t + (s.kost ?? 0), 0) / kostRows.length : null,
      cumKd: cd ? ck / cd : ck,
      cumWKd: wd ? wk / wd : wk,
    };
  });
}

export function operatorUsage(rows: StatRow[]) {
  const acc = new Map<string, { op: string; maps: number; k: number; d: number }>();
  for (const s of rows) {
    const op = s.operator.trim();
    if (!op) continue;
    const key = op.toLowerCase();
    const a = acc.get(key) ?? { op, maps: 0, k: 0, d: 0 };
    a.maps++;
    a.k += s.kills;
    a.d += s.deaths;
    acc.set(key, a);
  }
  return [...acc.values()].sort((a, b) => b.maps - a.maps || b.k - a.k);
}

/** Per-map K/D for one player (raw and weighted), plus team result on those maps. */
export function playerMaps(data: TeamData, idx: Index, rows: StatRow[]) {
  const byMap = new Map<number, StatRow[]>();
  for (const s of rows) {
    const mm = idx.matchMapById.get(s.matchMapId);
    if (!mm) continue;
    const list = byMap.get(mm.mapId) ?? [];
    list.push(s);
    byMap.set(mm.mapId, list);
  }
  return [...byMap.entries()].map(([mapId, list]) => {
    const agg = aggregate(data, idx, list);
    let wins = 0;
    for (const s of list) if (mapResult(idx.matchMapById.get(s.matchMapId)!) === "W") wins++;
    return { mapId, name: idx.mapById.get(mapId)?.name ?? "Unknown", agg, wins, played: list.length };
  });
}

export function matchTitle(idx: Index, m: Match) {
  return `vs ${idx.opponentById.get(m.opponentId)?.name ?? "Unknown team"}`;
}

export function playerName(p: Profile | undefined) {
  if (!p) return "Unknown player";
  return p.ign || p.displayName;
}
