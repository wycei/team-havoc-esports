-- Seed data: tier multipliers, map pool and app settings.
INSERT INTO "tier_multipliers" ("tier", "multiplier") VALUES
  ('S', 1.5),
  ('A', 1.3),
  ('B', 1.15),
  ('C', 1.0),
  ('D', 0.85),
  ('E', 0.7),
  ('F', 0.5)
ON CONFLICT ("tier") DO NOTHING;
--> statement-breakpoint
INSERT INTO "maps" ("name", "active", "sort_order") VALUES
  ('Bank', true, 1),
  ('Border', true, 2),
  ('Chalet', true, 3),
  ('Clubhouse', true, 4),
  ('Consulate', true, 5),
  ('Kafe Dostoyevsky', true, 6),
  ('Lair', true, 7),
  ('Nighthaven Labs', true, 8),
  ('Skyscraper', true, 9),
  ('Oregon', false, 10),
  ('Coastline', false, 11),
  ('Theme Park', false, 12),
  ('Villa', false, 13),
  ('Outback', false, 14),
  ('Emerald Plains', false, 15),
  ('Kanal', false, 16),
  ('Fortress', false, 17),
  ('Stadium Bravo', false, 18)
ON CONFLICT ("name") DO NOTHING;
--> statement-breakpoint
INSERT INTO "settings" ("key", "value") VALUES
  ('stratbook_url', 'https://example.com/your-stratbook'),
  ('team_timezone', 'Europe/London')
ON CONFLICT ("key") DO NOTHING;
