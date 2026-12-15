import { admin as identityAdmin } from "@netlify/identity";
import { and, asc, desc, eq, inArray, ne, notInArray, sql } from "drizzle-orm";
import {
  announcements,
  db,
  maps,
  matchMaps,
  matches,
  opponents,
  playerStats,
  profiles,
  rsvps,
  settings,
  tierMultipliers,
} from "../db/index.js";
import { isAdmin, isDesignatedAdminEmail, requireAdmin, requireApproved, type Viewer } from "./auth.js";
import { HttpError, TIERS, int, json, oneOf, optInt, optNum, readBody, str, url } from "./http.js";

export interface Ctx {
  req: Request;
  params: Record<string, string>;
  query: URLSearchParams;
  viewer: Viewer | null;
}

type Handler = (ctx: Ctx) => Promise<Response>;
type Route = { method: string; path: string; handler: Handler };

const routes: Route[] = [];
const on = (method: string, path: string, handler: Handler) => routes.push({ method, path, handler });

export function match(method: string, pathname: string) {
  const parts = pathname.replace(/\/+$/, "").split("/").filter(Boolean);
  for (const r of routes) {
    if (r.method !== method) continue;
    const rp = r.path.split("/").filter(Boolean);
    if (rp.length !== parts.length) continue;
    const params: Record<string, string> = {};
    let ok = true;
    for (let i = 0; i < rp.length; i++) {
      if (rp[i].startsWith(":")) params[rp[i].slice(1)] = decodeURIComponent(parts[i]);
      else if (rp[i] !== parts[i]) {
        ok = false;
        break;
      }
    }
    if (ok) return { handler: r.handler, params };
  }
  return null;
}

const idParam = (ctx: Ctx, name = "id") => int(ctx.params[name], name, 1, 2_147_483_647);

function publicProfile(p: typeof profiles.$inferSelect, includePrivate: boolean) {
  return {
    id: p.id,
    displayName: p.displayName,
    ign: p.ign,
    rosterRole: p.rosterRole,
    accessRole: p.accessRole,
    status: p.status,
    hasAccount: !!p.identityId,
    createdAt: p.createdAt,
    ...(includePrivate ? { email: p.email } : {}),
  };
}

/* ------------------------------------------------------------------ */
/* Current user                                                        */
/* ------------------------------------------------------------------ */

on("GET", "/api/me", async ({ viewer }) => {
  if (!viewer) throw new HttpError(401, "Please log in.");
  return json({ profile: publicProfile(viewer.profile, true) });
});

// Players can edit only their own name and in-game name.
on("PATCH", "/api/me", async (ctx) => {
  if (!ctx.viewer) throw new HttpError(401, "Please log in.");
  const body = await readBody(ctx.req);
  const patch: Partial<typeof profiles.$inferInsert> = { updatedAt: new Date() };
  if ("displayName" in body) patch.displayName = str(body.displayName, "Name", { max: 80, required: true });
  if ("ign" in body) patch.ign = str(body.ign, "In-game name", { max: 60 });
  const [p] = await db.update(profiles).set(patch).where(eq(profiles.id, ctx.viewer.profile.id)).returning();
  return json({ profile: publicProfile(p, true) });
});

/* ------------------------------------------------------------------ */
/* All team data (approved members only)                               */
/* ------------------------------------------------------------------ */

on("GET", "/api/data", async ({ viewer }) => {
  const v = requireApproved(viewer);
  const admin = isAdmin(v);
  const [p, m, t, s, o, mt, mm, ps, r, a] = await Promise.all([
    db.select().from(profiles).orderBy(asc(profiles.displayName)),
    db.select().from(maps).orderBy(asc(maps.sortOrder), asc(maps.name)),
    db.select().from(tierMultipliers),
    db.select().from(settings),
    db.select().from(opponents).orderBy(asc(opponents.name)),
    db.select().from(matches).orderBy(desc(matches.scheduledAt)),
    db.select().from(matchMaps).orderBy(asc(matchMaps.matchId), asc(matchMaps.position)),
    db.select().from(playerStats),
    db.select().from(rsvps),
    db.select().from(announcements).orderBy(desc(announcements.pinned), desc(announcements.createdAt)),
  ]);
  const visibleProfiles = admin ? p : p.filter((x) => x.status === "approved" || x.status === "removed");
  return json({
    profiles: visibleProfiles.map((x) => publicProfile(x, admin)),
    maps: m,
    tiers: Object.fromEntries(t.map((x) => [x.tier, x.multiplier])),
    settings: Object.fromEntries(s.map((x) => [x.key, x.value])),
    opponents: o,
    matches: mt,
    matchMaps: mm,
    stats: ps,
    rsvps: r,
    announcements: a,
  });
});

/* ------------------------------------------------------------------ */
/* RSVP (any approved player, own RSVP only)                            */
/* ------------------------------------------------------------------ */

on("PUT", "/api/matches/:id/rsvp", async (ctx) => {
  const v = requireApproved(ctx.viewer);
  const matchId = idParam(ctx);
  const body = await readBody(ctx.req);
  const response = oneOf(body.response, "RSVP", ["yes", "no", "maybe"] as const);
  const [m] = await db.select().from(matches).where(eq(matches.id, matchId)).limit(1);
  if (!m) throw new HttpError(404, "Match not found.");
  if (m.status === "cancelled") throw new HttpError(409, "This match was cancelled.");
  await db
    .insert(rsvps)
    .values({ matchId, profileId: v.profile.id, response })
    .onConflictDoUpdate({
      target: [rsvps.matchId, rsvps.profileId],
      set: { response, updatedAt: new Date() },
    });
  return json({ ok: true });
});

/* ------------------------------------------------------------------ */
/* Admin: users and roster                                              */
/* ------------------------------------------------------------------ */

const STATUSES = ["pending", "approved", "denied", "removed"] as const;

async function adminCount(excludeId?: number) {
  const rows = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(
      and(
        eq(profiles.accessRole, "admin"),
        eq(profiles.status, "approved"),
        excludeId ? ne(profiles.id, excludeId) : undefined,
      ),
    );
  return rows.length;
}

on("POST", "/api/admin/players", async (ctx) => {
  requireAdmin(ctx.viewer);
  const body = await readBody(ctx.req);
  const email = str(body.email, "Email", { max: 200 }).toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Email address looks invalid.");
  const [p] = await db
    .insert(profiles)
    .values({
      displayName: str(body.displayName, "Name", { max: 80, required: true }),
      ign: str(body.ign, "In-game name", { max: 60 }),
      rosterRole: oneOf(body.rosterRole ?? "core", "Roster role", ["core", "sub"] as const),
      email: email || null,
      status: "approved",
      accessRole: "player",
    })
    .returning();
  return json({ profile: publicProfile(p, true) }, 201);
});

on("PATCH", "/api/admin/players/:id", async (ctx) => {
  const v = requireAdmin(ctx.viewer);
  const id = idParam(ctx);
  const body = await readBody(ctx.req);
  const [target] = await db.select().from(profiles).where(eq(profiles.id, id)).limit(1);
  if (!target) throw new HttpError(404, "Player not found.");

  const patch: Partial<typeof profiles.$inferInsert> = { updatedAt: new Date() };
  if ("displayName" in body) patch.displayName = str(body.displayName, "Name", { max: 80, required: true });
  if ("ign" in body) patch.ign = str(body.ign, "In-game name", { max: 60 });
  if ("rosterRole" in body) patch.rosterRole = oneOf(body.rosterRole, "Roster role", ["core", "sub"] as const);
  if ("email" in body && !target.identityId) {
    const e = str(body.email, "Email", { max: 200 }).toLowerCase();
    patch.email = e || null;
  }
  if ("accessRole" in body) {
    const role = oneOf(body.accessRole, "Access role", ["admin", "player"] as const);
    if (role === "admin" && !target.identityId) throw new HttpError(409, "Only players with a login can be Admin.");
    if (role === "player" && target.accessRole === "admin") {
      if (target.id === v.profile.id) throw new HttpError(409, "You can't remove your own Admin role.");
      if (isDesignatedAdminEmail(target.email))
        throw new HttpError(409, "This account is the designated Admin (ADMIN_EMAIL) and stays Admin.");
      if ((await adminCount(target.id)) < 1) throw new HttpError(409, "The team needs at least one Admin.");
    }
    patch.accessRole = role;
  }
  if ("status" in body) {
    const status = oneOf(body.status, "Status", STATUSES);
    if (target.id === v.profile.id && status !== "approved") throw new HttpError(409, "You can't change your own access.");
    if (status !== "approved" && isDesignatedAdminEmail(target.email))
      throw new HttpError(409, "The designated Admin account can't be denied or removed.");
    patch.status = status;
  }
  const [p] = await db.update(profiles).set(patch).where(eq(profiles.id, id)).returning();
  return json({ profile: publicProfile(p, true) });
});

/**
 * mode=remove (default): deletes the login, keeps the player's history (stats stay in team totals).
 * mode=delete: deletes the login and the player record including all their stats and RSVPs.
 */
on("DELETE", "/api/admin/players/:id", async (ctx) => {
  const v = requireAdmin(ctx.viewer);
  const id = idParam(ctx);
  const mode = oneOf(ctx.query.get("mode") ?? "remove", "mode", ["remove", "delete"] as const);
  const [target] = await db.select().from(profiles).where(eq(profiles.id, id)).limit(1);
  if (!target) throw new HttpError(404, "Player not found.");
  if (target.id === v.profile.id) throw new HttpError(409, "You can't remove your own account.");
  if (isDesignatedAdminEmail(target.email)) throw new HttpError(409, "The designated Admin account can't be removed.");

  if (target.identityId) {
    try {
      await identityAdmin.deleteUser(target.identityId);
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status !== 404) {
        console.error("Identity deleteUser failed", err);
        throw new HttpError(502, "Couldn't delete the login account. Try again.");
      }
    }
  }
  if (mode === "delete") {
    await db.delete(profiles).where(eq(profiles.id, id));
  } else {
    await db
      .update(profiles)
      .set({ identityId: null, status: "removed", accessRole: "player", updatedAt: new Date() })
      .where(eq(profiles.id, id));
  }
  return json({ ok: true });
});

/* ------------------------------------------------------------------ */
/* Admin: map pool, tiers, settings                                     */
/* ------------------------------------------------------------------ */

on("POST", "/api/admin/maps", async (ctx) => {
  requireAdmin(ctx.viewer);
  const body = await readBody(ctx.req);
  const [{ max }] = await db.select({ max: sql<number>`coalesce(max(${maps.sortOrder}), 0)` }).from(maps);
  const [m] = await db
    .insert(maps)
    .values({ name: str(body.name, "Map name", { max: 60, required: true }), active: body.active !== false, sortOrder: Number(max) + 1 })
    .returning();
  return json({ map: m }, 201);
});

on("PATCH", "/api/admin/maps/:id", async (ctx) => {
  requireAdmin(ctx.viewer);
  const body = await readBody(ctx.req);
  const patch: Partial<typeof maps.$inferInsert> = {};
  if ("name" in body) patch.name = str(body.name, "Map name", { max: 60, required: true });
  if ("active" in body) patch.active = body.active === true;
  if ("sortOrder" in body) patch.sortOrder = int(body.sortOrder, "Order", 0, 10000);
  const [m] = await db.update(maps).set(patch).where(eq(maps.id, idParam(ctx))).returning();
  if (!m) throw new HttpError(404, "Map not found.");
  return json({ map: m });
});

on("DELETE", "/api/admin/maps/:id", async (ctx) => {
  requireAdmin(ctx.viewer);
  const id = idParam(ctx);
  const used = await db.select({ id: matchMaps.id }).from(matchMaps).where(eq(matchMaps.mapId, id)).limit(1);
  if (used.length) throw new HttpError(409, "This map has been played or booked. Disable it instead so its history is kept.");
  await db.delete(maps).where(eq(maps.id, id));
  return json({ ok: true });
});

on("PUT", "/api/admin/tiers", async (ctx) => {
  requireAdmin(ctx.viewer);
  const body = await readBody(ctx.req);
  for (const tier of TIERS) {
    if (!(tier in body)) continue;
    const multiplier = optNum(body[tier], `Tier ${tier} multiplier`, 0.01, 10);
    if (multiplier === null) throw new HttpError(400, `Tier ${tier} multiplier is required.`);
    await db
      .insert(tierMultipliers)
      .values({ tier, multiplier })
      .onConflictDoUpdate({ target: tierMultipliers.tier, set: { multiplier } });
  }
  return json({ ok: true });
});

on("PUT", "/api/admin/settings", async (ctx) => {
  requireAdmin(ctx.viewer);
  const body = await readBody(ctx.req);
  const values: Record<string, string> = {};
  if ("stratbook_url" in body) values.stratbook_url = url(body.stratbook_url, "Stratbook link");
  if ("team_timezone" in body) {
    const tz = str(body.team_timezone, "Team timezone", { max: 60, required: true });
    try {
      new Intl.DateTimeFormat("en-GB", { timeZone: tz });
    } catch {
      throw new HttpError(400, "Team timezone isn't a recognised timezone.");
    }
    values.team_timezone = tz;
  }
  for (const [key, value] of Object.entries(values)) {
    await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
  }
  return json({ ok: true });
});

/* ------------------------------------------------------------------ */
/* Admin: announcements                                                 */
/* ------------------------------------------------------------------ */

on("POST", "/api/admin/announcements", async (ctx) => {
  const v = requireAdmin(ctx.viewer);
  const body = await readBody(ctx.req);
  const [a] = await db
    .insert(announcements)
    .values({
      title: str(body.title, "Title", { max: 140, required: true }),
      body: str(body.body, "Message", { max: 5000 }),
      pinned: body.pinned === true,
      authorId: v.profile.id,
    })
    .returning();
  return json({ announcement: a }, 201);
});

on("PATCH", "/api/admin/announcements/:id", async (ctx) => {
  requireAdmin(ctx.viewer);
  const body = await readBody(ctx.req);
  const patch: Partial<typeof announcements.$inferInsert> = { updatedAt: new Date() };
  if ("title" in body) patch.title = str(body.title, "Title", { max: 140, required: true });
  if ("body" in body) patch.body = str(body.body, "Message", { max: 5000 });
  if ("pinned" in body) patch.pinned = body.pinned === true;
  const [a] = await db.update(announcements).set(patch).where(eq(announcements.id, idParam(ctx))).returning();
  if (!a) throw new HttpError(404, "Announcement not found.");
  return json({ announcement: a });
});

on("DELETE", "/api/admin/announcements/:id", async (ctx) => {
  requireAdmin(ctx.viewer);
  await db.delete(announcements).where(eq(announcements.id, idParam(ctx)));
  return json({ ok: true });
});

/* ------------------------------------------------------------------ */
/* Admin: opponents                                                     */
/* ------------------------------------------------------------------ */

on("POST", "/api/admin/opponents", async (ctx) => {
  requireAdmin(ctx.viewer);
  const body = await readBody(ctx.req);
  const [o] = await db
    .insert(opponents)
    .values({
      name: str(body.name, "Team name", { max: 80, required: true }),
      tier: oneOf(body.tier, "Tier", TIERS),
      notes: str(body.notes, "Notes", { max: 5000 }),
    })
    .returning();
  return json({ opponent: o }, 201);
});

on("PATCH", "/api/admin/opponents/:id", async (ctx) => {
  requireAdmin(ctx.viewer);
  const id = idParam(ctx);
  const body = await readBody(ctx.req);
  const patch: Partial<typeof opponents.$inferInsert> = {};
  if ("name" in body) patch.name = str(body.name, "Team name", { max: 80, required: true });
  if ("tier" in body) patch.tier = oneOf(body.tier, "Tier", TIERS);
  if ("notes" in body) patch.notes = str(body.notes, "Notes", { max: 5000 });
  const [o] = await db.update(opponents).set(patch).where(eq(opponents.id, id)).returning();
  if (!o) throw new HttpError(404, "Opponent not found.");
  if (patch.tier && body.applyTierToMatches === true) {
    await db.update(matches).set({ tier: patch.tier }).where(eq(matches.opponentId, id));
  }
  return json({ opponent: o });
});

on("DELETE", "/api/admin/opponents/:id", async (ctx) => {
  requireAdmin(ctx.viewer);
  const id = idParam(ctx);
  const used = await db.select({ id: matches.id }).from(matches).where(eq(matches.opponentId, id)).limit(1);
  if (used.length) throw new HttpError(409, "This team has scrims or gamedays logged. Delete those first.");
  await db.delete(opponents).where(eq(opponents.id, id));
  return json({ ok: true });
});

/* ------------------------------------------------------------------ */
/* Admin: scrims and gamedays                                           */
/* ------------------------------------------------------------------ */

function parseWhen(v: unknown) {
  const s = str(v, "Date and time", { required: true, max: 40 });
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) throw new HttpError(400, "Date and time is invalid.");
  return d;
}

function parseTz(v: unknown) {
  const tz = str(v, "Timezone", { max: 60 }) || "UTC";
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone: tz });
  } catch {
    throw new HttpError(400, "Timezone isn't recognised.");
  }
  return tz;
}

async function parseMapIds(v: unknown): Promise<number[]> {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v) || v.length > 10) throw new HttpError(400, "Choose up to 10 maps.");
  const ids = v.map((x, i) => int(x, `Map ${i + 1}`, 1, 2_147_483_647));
  if (ids.length) {
    const found = await db.select({ id: maps.id }).from(maps).where(inArray(maps.id, ids));
    if (found.length !== new Set(ids).size) throw new HttpError(400, "One of the chosen maps doesn't exist.");
  }
  return ids;
}

async function syncPlannedMaps(matchId: number, mapIds: number[]) {
  const existing = await db
    .select()
    .from(matchMaps)
    .where(eq(matchMaps.matchId, matchId))
    .orderBy(asc(matchMaps.position));
  for (let i = 0; i < mapIds.length; i++) {
    const row = existing[i];
    if (row) {
      if (row.mapId !== mapIds[i] || row.position !== i + 1)
        await db.update(matchMaps).set({ mapId: mapIds[i], position: i + 1 }).where(eq(matchMaps.id, row.id));
    } else {
      await db.insert(matchMaps).values({ matchId, mapId: mapIds[i], position: i + 1 });
    }
  }
  const extra = existing.slice(mapIds.length).map((r) => r.id);
  if (extra.length) await db.delete(matchMaps).where(inArray(matchMaps.id, extra));
}

on("POST", "/api/admin/matches", async (ctx) => {
  requireAdmin(ctx.viewer);
  const body = await readBody(ctx.req);
  const opponentId = int(body.opponentId, "Opponent", 1, 2_147_483_647);
  const [opp] = await db.select().from(opponents).where(eq(opponents.id, opponentId)).limit(1);
  if (!opp) throw new HttpError(400, "Choose an opponent from the list.");
  const mapIds = await parseMapIds(body.mapIds);
  const kind = oneOf(body.kind ?? "scrim", "Type", ["scrim", "gameday"] as const);
  const [m] = await db
    .insert(matches)
    .values({
      kind,
      opponentId,
      tier: opp.tier,
      scheduledAt: parseWhen(body.scheduledAt),
      timezone: parseTz(body.timezone),
      numMaps: int(body.numMaps ?? (mapIds.length || 1), "Number of maps", 1, 10),
      status: oneOf(body.status ?? "scheduled", "Status", ["scheduled", "completed", "cancelled"] as const),
      notes: str(body.notes, "Notes", { max: 5000 }),
      vodUrl: url(body.vodUrl, "VOD link"),
      competition: str(body.competition, "Competition", { max: 120 }),
      matchType: str(body.matchType, "Match type", { max: 60 }),
    })
    .returning();
  await syncPlannedMaps(m.id, mapIds);
  return json({ match: m }, 201);
});

on("PATCH", "/api/admin/matches/:id", async (ctx) => {
  requireAdmin(ctx.viewer);
  const id = idParam(ctx);
  const body = await readBody(ctx.req);
  const [current] = await db.select().from(matches).where(eq(matches.id, id)).limit(1);
  if (!current) throw new HttpError(404, "Match not found.");
  const patch: Partial<typeof matches.$inferInsert> = {};
  if ("opponentId" in body) {
    const opponentId = int(body.opponentId, "Opponent", 1, 2_147_483_647);
    const [opp] = await db.select().from(opponents).where(eq(opponents.id, opponentId)).limit(1);
    if (!opp) throw new HttpError(400, "Choose an opponent from the list.");
    patch.opponentId = opponentId;
    if (opponentId !== current.opponentId) patch.tier = opp.tier;
  }
  if ("tier" in body) patch.tier = oneOf(body.tier, "Tier", TIERS);
  if ("kind" in body) patch.kind = oneOf(body.kind, "Type", ["scrim", "gameday"] as const);
  if ("scheduledAt" in body) patch.scheduledAt = parseWhen(body.scheduledAt);
  if ("timezone" in body) patch.timezone = parseTz(body.timezone);
  if ("numMaps" in body) patch.numMaps = int(body.numMaps, "Number of maps", 1, 10);
  if ("status" in body) patch.status = oneOf(body.status, "Status", ["scheduled", "completed", "cancelled"] as const);
  if ("notes" in body) patch.notes = str(body.notes, "Notes", { max: 5000 });
  if ("vodUrl" in body) patch.vodUrl = url(body.vodUrl, "VOD link");
  if ("competition" in body) patch.competition = str(body.competition, "Competition", { max: 120 });
  if ("matchType" in body) patch.matchType = str(body.matchType, "Match type", { max: 60 });
  const [m] = Object.keys(patch).length
    ? await db.update(matches).set(patch).where(eq(matches.id, id)).returning()
    : [current];
  if ("mapIds" in body) await syncPlannedMaps(id, await parseMapIds(body.mapIds));
  return json({ match: m });
});

on("DELETE", "/api/admin/matches/:id", async (ctx) => {
  requireAdmin(ctx.viewer);
  await db.delete(matches).where(eq(matches.id, idParam(ctx)));
  return json({ ok: true });
});

/** Replace the per-map results of a match. Maps left out are deleted (with their player stats). */
on("PUT", "/api/admin/matches/:id/results", async (ctx) => {
  requireAdmin(ctx.viewer);
  const id = idParam(ctx);
  const body = await readBody(ctx.req);
  const [current] = await db.select().from(matches).where(eq(matches.id, id)).limit(1);
  if (!current) throw new HttpError(404, "Match not found.");
  if (!Array.isArray(body.maps) || body.maps.length > 10) throw new HttpError(400, "Add between 1 and 10 maps.");

  const rows = body.maps.map((raw: unknown, i: number) => {
    if (!raw || typeof raw !== "object") throw new HttpError(400, `Map ${i + 1} is invalid.`);
    const r = raw as Record<string, unknown>;
    const label = `Map ${i + 1}`;
    const row = {
      id: optInt(r.id, `${label} id`, 1, 2_147_483_647),
      mapId: int(r.mapId, `${label}: map`, 1, 2_147_483_647),
      roundsWon: optInt(r.roundsWon, `${label}: rounds won`, 0, 99),
      roundsLost: optInt(r.roundsLost, `${label}: rounds lost`, 0, 99),
      atkWon: optInt(r.atkWon, `${label}: attack rounds won`, 0, 99),
      atkLost: optInt(r.atkLost, `${label}: attack rounds lost`, 0, 99),
      defWon: optInt(r.defWon, `${label}: defense rounds won`, 0, 99),
      defLost: optInt(r.defLost, `${label}: defense rounds lost`, 0, 99),
      notes: str(r.notes, `${label}: notes`, { max: 2000 }),
      position: i + 1,
    };
    if ((row.roundsWon === null) !== (row.roundsLost === null))
      throw new HttpError(400, `${label}: enter both rounds won and rounds lost.`);
    if (row.atkWon !== null && row.defWon !== null && row.roundsWon !== null && row.atkWon + row.defWon !== row.roundsWon)
      throw new HttpError(400, `${label}: attack + defense rounds won must equal rounds won (${row.roundsWon}).`);
    if (row.atkLost !== null && row.defLost !== null && row.roundsLost !== null && row.atkLost + row.defLost !== row.roundsLost)
      throw new HttpError(400, `${label}: attack + defense rounds lost must equal rounds lost (${row.roundsLost}).`);
    return row;
  });

  const existing = await db.select({ id: matchMaps.id }).from(matchMaps).where(eq(matchMaps.matchId, id));
  const existingIds = new Set(existing.map((e) => e.id));
  const keep: number[] = [];
  for (const row of rows) {
    const { id: rowId, ...values } = row;
    if (rowId && existingIds.has(rowId)) {
      await db.update(matchMaps).set(values).where(eq(matchMaps.id, rowId));
      keep.push(rowId);
    } else {
      const [ins] = await db.insert(matchMaps).values({ ...values, matchId: id }).returning({ id: matchMaps.id });
      keep.push(ins.id);
    }
  }
  await db
    .delete(matchMaps)
    .where(and(eq(matchMaps.matchId, id), keep.length ? notInArray(matchMaps.id, keep) : undefined));

  const patch: Partial<typeof matches.$inferInsert> = { numMaps: Math.max(1, rows.length) };
  if ("vodUrl" in body) patch.vodUrl = url(body.vodUrl, "VOD link");
  if ("notes" in body) patch.notes = str(body.notes, "Notes", { max: 5000 });
  if (rows.some((r) => r.roundsWon !== null) && current.status === "scheduled") patch.status = "completed";
  await db.update(matches).set(patch).where(eq(matches.id, id));
  return json({ ok: true });
});

/* ------------------------------------------------------------------ */
/* Admin: player stats per map                                          */
/* ------------------------------------------------------------------ */

on("PUT", "/api/admin/match-maps/:id/stats", async (ctx) => {
  requireAdmin(ctx.viewer);
  const matchMapId = idParam(ctx);
  const body = await readBody(ctx.req);
  const [mm] = await db.select().from(matchMaps).where(eq(matchMaps.id, matchMapId)).limit(1);
  if (!mm) throw new HttpError(404, "Map not found.");
  if (!Array.isArray(body.rows) || body.rows.length > 20) throw new HttpError(400, "Send up to 20 player rows.");

  const rows = body.rows.map((raw: unknown, i: number) => {
    const r = (raw ?? {}) as Record<string, unknown>;
    const label = `Row ${i + 1}`;
    return {
      matchMapId,
      profileId: int(r.profileId, `${label}: player`, 1, 2_147_483_647),
      kills: int(r.kills ?? 0, `${label}: kills`, 0, 99),
      deaths: int(r.deaths ?? 0, `${label}: deaths`, 0, 99),
      assists: int(r.assists ?? 0, `${label}: assists`, 0, 99),
      openingKills: int(r.openingKills ?? 0, `${label}: opening kills`, 0, 99),
      openingDeaths: int(r.openingDeaths ?? 0, `${label}: opening deaths`, 0, 99),
      plants: int(r.plants ?? 0, `${label}: plants`, 0, 99),
      clutches: int(r.clutches ?? 0, `${label}: clutches`, 0, 99),
      hsPct: optNum(r.hsPct, `${label}: headshot %`, 0, 100),
      kost: optNum(r.kost, `${label}: KOST`, 0, 100),
      operator: str(r.operator, `${label}: operator`, { max: 40 }),
    };
  });
  const ids = rows.map((r: { profileId: number }) => r.profileId);
  if (new Set(ids).size !== ids.length) throw new HttpError(400, "Each player can only appear once per map.");
  if (ids.length) {
    const found = await db.select({ id: profiles.id }).from(profiles).where(inArray(profiles.id, ids));
    if (found.length !== ids.length) throw new HttpError(400, "One of the players doesn't exist.");
  }

  await db
    .delete(playerStats)
    .where(and(eq(playerStats.matchMapId, matchMapId), ids.length ? notInArray(playerStats.profileId, ids) : undefined));
  for (const row of rows) {
    const { matchMapId: _m, profileId: _p, ...set } = row;
    await db
      .insert(playerStats)
      .values(row)
      .onConflictDoUpdate({ target: [playerStats.matchMapId, playerStats.profileId], set });
  }
  return json({ ok: true, saved: rows.length });
});
