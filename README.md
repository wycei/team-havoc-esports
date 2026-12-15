# Team Havoc — R6 Siege Ops Hub

Private team web app for the Team Havoc Rainbow Six Siege squad: scrims, results, player stats with tier weighting, map analytics and admin tools.

## Tech
- React 18 + Vite + TypeScript (frontend, `src/`)
- Netlify Functions (`netlify/functions/api.mts`, routes in `server/`)
- Netlify Database (Postgres) via Drizzle ORM (`db/schema.ts`, migrations in `netlify/database/migrations/`)
- Netlify Identity for email/password login and password reset

## Setup
1. Set the `ADMIN_EMAIL` environment variable to your email (Open Manage and search for 'environment variables').
2. Sign up in the app with that email and confirm it; your account is approved as Admin automatically. Everyone else lands on "Pending approval".
3. Migrations (schema + seed maps/tiers/settings) apply automatically on deploy.

## Run locally
```
npm install
netlify dev --port 8889
```

## Pages
Dashboard, Roster and player profiles, Scrim Booking (list + calendar, RSVP), Scrim Results, Gameday Results, Match detail, Stats Entry (Admin), Opponents, Leaderboard, Map Analytics, Stratbook, My profile, and the Admin command center (approvals, players, logged data, map pool, tiers, settings, announcements, CSV export).

## Stats
Havoc Rating per player per map = (Kills + 0.5 x Assists) / Deaths (deaths of 0 count as 1).
Weighted rating = Havoc Rating x the opponent's tier multiplier (edit in Admin > Tiers). Overall ratings average each map weighted by rounds played.

## Roadmap
See PLAN.md.
