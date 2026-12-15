export type Tier = "S" | "A" | "B" | "C" | "D" | "E" | "F";
export const TIERS: Tier[] = ["S", "A", "B", "C", "D", "E", "F"];
export type Kind = "scrim" | "gameday";
export type Scope = "all" | Kind;

export interface Profile {
  id: number;
  displayName: string;
  ign: string;
  rosterRole: "core" | "sub";
  accessRole: "admin" | "player";
  status: "pending" | "approved" | "denied" | "removed";
  hasAccount: boolean;
  createdAt: string;
  email?: string | null;
}

export interface MapRow {
  id: number;
  name: string;
  active: boolean;
  sortOrder: number;
}

export interface Opponent {
  id: number;
  name: string;
  tier: Tier;
  notes: string;
  createdAt: string;
}

export interface Match {
  id: number;
  kind: Kind;
  opponentId: number;
  tier: Tier;
  scheduledAt: string;
  timezone: string;
  numMaps: number;
  status: "scheduled" | "completed" | "cancelled";
  notes: string;
  vodUrl: string;
  competition: string;
  matchType: string;
  createdAt: string;
}

export interface MatchMap {
  id: number;
  matchId: number;
  mapId: number;
  position: number;
  roundsWon: number | null;
  roundsLost: number | null;
  atkWon: number | null;
  atkLost: number | null;
  defWon: number | null;
  defLost: number | null;
  notes: string;
}

export interface StatRow {
  id: number;
  matchMapId: number;
  profileId: number;
  kills: number;
  deaths: number;
  assists: number;
  openingKills: number;
  openingDeaths: number;
  plants: number;
  clutches: number;
  hsPct: number | null;
  kost: number | null;
  operator: string;
}

export interface Rsvp {
  id: number;
  matchId: number;
  profileId: number;
  response: "yes" | "no" | "maybe";
  updatedAt: string;
}

export interface Announcement {
  id: number;
  title: string;
  body: string;
  pinned: boolean;
  authorId: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface TeamData {
  profiles: Profile[];
  maps: MapRow[];
  tiers: Record<string, number>;
  settings: Record<string, string>;
  opponents: Opponent[];
  matches: Match[];
  matchMaps: MatchMap[];
  stats: StatRow[];
  rsvps: Rsvp[];
  announcements: Announcement[];
}
