# Team Havoc — Build Plan

1. [x] Backend: database schema (players, maps, opponents, scrims/gamedays, map results, player stats, RSVPs, announcements, settings) with seed data for the map pool, tier multipliers and stratbook link
2. [x] Server API with server-side access rules (pending/approved/denied, Admin vs Player) for every route, including RSVP, roster, map pool, tiers, settings, announcements, opponents, matches, results and stats
3. [x] Login, sign-up, password reset, Pending approval screen; ADMIN_EMAIL designates the Admin
4. [x] Theme, layout shell (sidebar / bottom nav), shared UI states, charts, stats engine (raw + tier-weighted)
5. [ ] Wire router + Layout + DataProvider into src/main.tsx (currently shows a welcome card after approval)
6. [ ] Pages: Dashboard, Roster + player profile, Scrim Booking (list/calendar, RSVP), Scrim Results, Gameday Results
7. [ ] Stats Entry grid (tab-friendly, copy from previous map)
8. [ ] Opponents, Leaderboard, Map Analytics, Stratbook, My profile
9. [ ] Admin section (approvals, users, map pool, tiers, stratbook URL, announcements, CSV export, edit/delete with confirmation)
