# Agent notes

- Remaining work is tracked in PLAN.md — start there.
- Backend: single function `netlify/functions/api.mts` mounts `/api/*`; routes in `server/routes.ts`; auth in `server/auth.ts` (`loadViewer`, `requireApproved`, `requireAdmin`). All permission checks are server-side; never rely on hidden UI.
- `GET /api/data` returns all team data in one payload; the frontend computes stats client-side in `src/lib/stats.ts` (raw + tier-weighted, weights from `tier_multipliers`).
- Matches table holds both scrims and gamedays (`kind`); tier is copied from the opponent at creation.
- Schema changes: edit `db/schema.ts`, then `npx drizzle-kit generate --name <name>` (drizzle-orm/kit on `@beta`). Never edit applied migrations.
- Admin is designated by the `ADMIN_EMAIL` env var (comma-separated allowed).
- Frontend: `src/lib/{api,auth,data}.ts(x)`, shared UI in `src/components/`, pages in `src/pages/`. Theme tokens in `src/styles.css`.
- Replace `public/logo.svg` to change the logo.
