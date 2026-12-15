import { getUser } from "@netlify/identity";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db, profiles } from "../db/index.js";
import { HttpError } from "./http.js";

export type Profile = typeof profiles.$inferSelect;

export interface Viewer {
  identityId: string;
  email: string;
  profile: Profile;
}

function adminEmails(): string[] {
  const raw = process.env.ADMIN_EMAIL ?? "";
  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Resolves the logged-in Identity user (verified with Netlify Identity on every
 * request) and their team profile, creating the profile on first visit.
 * New accounts start as "pending". The account whose email matches ADMIN_EMAIL
 * is always approved and given the Admin role.
 */
export async function loadViewer(): Promise<Viewer | null> {
  const user = await getUser();
  if (!user?.id) return null;
  const email = (user.email ?? "").trim().toLowerCase();
  const meta = (user.userMetadata ?? {}) as Record<string, unknown>;
  const isDesignatedAdmin = !!email && adminEmails().includes(email);

  let [profile] = await db.select().from(profiles).where(eq(profiles.identityId, user.id)).limit(1);

  if (!profile && email) {
    // Link to a player the Admin added manually with the same email address.
    const [manual] = await db
      .select()
      .from(profiles)
      .where(
        and(
          isNull(profiles.identityId),
          eq(sql`lower(${profiles.email})`, email),
          eq(profiles.status, "approved"),
        ),
      )
      .limit(1);
    if (manual) {
      [profile] = await db
        .update(profiles)
        .set({ identityId: user.id, updatedAt: new Date() })
        .where(eq(profiles.id, manual.id))
        .returning();
    }
  }

  if (!profile) {
    const displayName =
      (typeof meta.full_name === "string" && meta.full_name.trim()) || email.split("@")[0] || "Player";
    const ign = typeof meta.ign === "string" ? meta.ign.trim().slice(0, 60) : "";
    [profile] = await db
      .insert(profiles)
      .values({
        identityId: user.id,
        email,
        displayName: displayName.slice(0, 80),
        ign,
        status: isDesignatedAdmin ? "approved" : "pending",
        accessRole: isDesignatedAdmin ? "admin" : "player",
      })
      .onConflictDoNothing({ target: profiles.identityId })
      .returning();
    if (!profile) {
      [profile] = await db.select().from(profiles).where(eq(profiles.identityId, user.id)).limit(1);
    }
  }

  if (isDesignatedAdmin && (profile.accessRole !== "admin" || profile.status !== "approved")) {
    [profile] = await db
      .update(profiles)
      .set({ accessRole: "admin", status: "approved", updatedAt: new Date() })
      .where(eq(profiles.id, profile.id))
      .returning();
  }

  if (email && profile.email !== email) {
    [profile] = await db.update(profiles).set({ email }).where(eq(profiles.id, profile.id)).returning();
  }

  return { identityId: user.id, email, profile };
}

export function isAdmin(v: Viewer) {
  return v.profile.status === "approved" && v.profile.accessRole === "admin";
}

export function isDesignatedAdminEmail(email: string | null | undefined) {
  return !!email && adminEmails().includes(email.trim().toLowerCase());
}

export function requireApproved(v: Viewer | null): Viewer {
  if (!v) throw new HttpError(401, "Please log in.");
  if (v.profile.status !== "approved") throw new HttpError(403, "Your account is waiting for Admin approval.");
  return v;
}

export function requireAdmin(v: Viewer | null): Viewer {
  const viewer = requireApproved(v);
  if (!isAdmin(viewer)) throw new HttpError(403, "Only the Admin can do that.");
  return viewer;
}
