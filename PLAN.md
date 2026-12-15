# Team Havoc — Build Plan

1. [x] Backend: database schema (players, maps, opponents, scrims/gamedays, map results, player stats, RSVPs, announcements, settings) with seed data for the map pool, tier multipliers and stratbook link
2. [x] Server API with server-side access rules (pending/approved/denied, Admin vs Player) for every route, including RSVP, roster, map pool, tiers, settings, announcements, opponents, matches, results and stats
3. [x] Login, sign-up, password reset, Pending approval screen; ADMIN_EMAIL designates the Admin
4. [x] Theme, layout shell (sidebar / bottom nav), shared UI states, charts, stats engine (raw + tier-weighted)
5. [x] Wire router + Layout + DataProvider into src/main.tsx (currently shows a welcome card after approval)
6. [x] Pages: Dashboard, Roster + player profile, Scrim Booking (list/calendar, RSVP), Scrim Results, Gameday Results
7. [x] Stats Entry grid (tab-friendly, copy from previous map)
8. [x] Opponents, Leaderboard, Map Analytics, Stratbook, My profile
9. [x] Admin section (approvals, users, map pool, tiers, stratbook URL, announcements, CSV export, edit/delete with confirmation)

10. [x] Havoc Rating = (Kills + 0.5 x Assists) / max(1, Deaths); weighted = rating x tier multiplier, averaged by rounds played (src/lib/rating.ts)
11. [x] Havoc palette (blood red #E10600, hazard orange #FF6A00) in src/styles.css
