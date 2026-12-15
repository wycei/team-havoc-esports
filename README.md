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

## Roadmap
See PLAN.md — the remaining work is the team pages and Admin section UI on top of the finished API.
