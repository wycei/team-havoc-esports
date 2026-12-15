import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  doublePrecision,
  timestamp,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

/** Team members. A row exists for every Identity account that has logged in,
 *  plus players the Admin adds manually (identity_id is null for those). */
export const profiles = pgTable(
  "profiles",
  {
    id: serial().primaryKey(),
    identityId: text("identity_id").unique(),
    email: text(),
    displayName: text("display_name").notNull().default(""),
    ign: text().notNull().default(""),
    // 'core' | 'sub'
    rosterRole: text("roster_role").notNull().default("core"),
    // 'admin' | 'player'
    accessRole: text("access_role").notNull().default("player"),
    // 'pending' | 'approved' | 'denied' | 'removed'
    status: text().notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("profiles_email_idx").on(t.email)],
);

export const maps = pgTable("maps", {
  id: serial().primaryKey(),
  name: text().notNull().unique(),
  active: boolean().notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
});

/** Tier letter -> stat weight multiplier. */
export const tierMultipliers = pgTable("tier_multipliers", {
  tier: text().primaryKey(),
  multiplier: doublePrecision().notNull(),
});

export const settings = pgTable("settings", {
  key: text().primaryKey(),
  value: text().notNull().default(""),
});

export const opponents = pgTable("opponents", {
  id: serial().primaryKey(),
  name: text().notNull().unique(),
  tier: text().notNull().default("C"),
  notes: text().notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** A scrim or a gameday (official match). */
export const matches = pgTable(
  "matches",
  {
    id: serial().primaryKey(),
    // 'scrim' | 'gameday'
    kind: text().notNull().default("scrim"),
    opponentId: integer("opponent_id")
      .notNull()
      .references(() => opponents.id, { onDelete: "restrict" }),
    // Tier of the opponent, copied from the opponent when the match is created.
    tier: text().notNull().default("C"),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
    timezone: text().notNull().default("UTC"),
    numMaps: integer("num_maps").notNull().default(1),
    // 'scheduled' | 'completed' | 'cancelled'
    status: text().notNull().default("scheduled"),
    notes: text().notNull().default(""),
    vodUrl: text("vod_url").notNull().default(""),
    competition: text().notNull().default(""),
    matchType: text("match_type").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("matches_scheduled_idx").on(t.scheduledAt)],
);

/** One map within a match. Scores are null until a result is recorded. */
export const matchMaps = pgTable(
  "match_maps",
  {
    id: serial().primaryKey(),
    matchId: integer("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    mapId: integer("map_id")
      .notNull()
      .references(() => maps.id, { onDelete: "restrict" }),
    position: integer().notNull().default(1),
    roundsWon: integer("rounds_won"),
    roundsLost: integer("rounds_lost"),
    atkWon: integer("atk_won"),
    atkLost: integer("atk_lost"),
    defWon: integer("def_won"),
    defLost: integer("def_lost"),
    notes: text().notNull().default(""),
  },
  (t) => [index("match_maps_match_idx").on(t.matchId)],
);

export const playerStats = pgTable(
  "player_stats",
  {
    id: serial().primaryKey(),
    matchMapId: integer("match_map_id")
      .notNull()
      .references(() => matchMaps.id, { onDelete: "cascade" }),
    profileId: integer("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    kills: integer().notNull().default(0),
    deaths: integer().notNull().default(0),
    assists: integer().notNull().default(0),
    openingKills: integer("opening_kills").notNull().default(0),
    openingDeaths: integer("opening_deaths").notNull().default(0),
    plants: integer().notNull().default(0),
    clutches: integer().notNull().default(0),
    hsPct: doublePrecision("hs_pct"),
    kost: doublePrecision(),
    operator: text().notNull().default(""),
  },
  (t) => [uniqueIndex("player_stats_map_player_uq").on(t.matchMapId, t.profileId)],
);

export const rsvps = pgTable(
  "rsvps",
  {
    id: serial().primaryKey(),
    matchId: integer("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    profileId: integer("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    // 'yes' | 'no' | 'maybe'
    response: text().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("rsvps_match_player_uq").on(t.matchId, t.profileId)],
);

export const announcements = pgTable("announcements", {
  id: serial().primaryKey(),
  title: text().notNull(),
  body: text().notNull().default(""),
  pinned: boolean().notNull().default(false),
  authorId: integer("author_id").references(() => profiles.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
