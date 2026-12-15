CREATE TABLE "announcements" (
	"id" serial PRIMARY KEY,
	"title" text NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"pinned" boolean DEFAULT false NOT NULL,
	"author_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "maps" (
	"id" serial PRIMARY KEY,
	"name" text NOT NULL UNIQUE,
	"active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "match_maps" (
	"id" serial PRIMARY KEY,
	"match_id" integer NOT NULL,
	"map_id" integer NOT NULL,
	"position" integer DEFAULT 1 NOT NULL,
	"rounds_won" integer,
	"rounds_lost" integer,
	"atk_won" integer,
	"atk_lost" integer,
	"def_won" integer,
	"def_lost" integer,
	"notes" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "matches" (
	"id" serial PRIMARY KEY,
	"kind" text DEFAULT 'scrim' NOT NULL,
	"opponent_id" integer NOT NULL,
	"tier" text DEFAULT 'C' NOT NULL,
	"scheduled_at" timestamp with time zone NOT NULL,
	"timezone" text DEFAULT 'UTC' NOT NULL,
	"num_maps" integer DEFAULT 1 NOT NULL,
	"status" text DEFAULT 'scheduled' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"vod_url" text DEFAULT '' NOT NULL,
	"competition" text DEFAULT '' NOT NULL,
	"match_type" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "opponents" (
	"id" serial PRIMARY KEY,
	"name" text NOT NULL UNIQUE,
	"tier" text DEFAULT 'C' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "player_stats" (
	"id" serial PRIMARY KEY,
	"match_map_id" integer NOT NULL,
	"profile_id" integer NOT NULL,
	"kills" integer DEFAULT 0 NOT NULL,
	"deaths" integer DEFAULT 0 NOT NULL,
	"assists" integer DEFAULT 0 NOT NULL,
	"opening_kills" integer DEFAULT 0 NOT NULL,
	"opening_deaths" integer DEFAULT 0 NOT NULL,
	"plants" integer DEFAULT 0 NOT NULL,
	"clutches" integer DEFAULT 0 NOT NULL,
	"hs_pct" double precision,
	"kost" double precision,
	"operator" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" serial PRIMARY KEY,
	"identity_id" text UNIQUE,
	"email" text,
	"display_name" text DEFAULT '' NOT NULL,
	"ign" text DEFAULT '' NOT NULL,
	"roster_role" text DEFAULT 'core' NOT NULL,
	"access_role" text DEFAULT 'player' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rsvps" (
	"id" serial PRIMARY KEY,
	"match_id" integer NOT NULL,
	"profile_id" integer NOT NULL,
	"response" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"key" text PRIMARY KEY,
	"value" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tier_multipliers" (
	"tier" text PRIMARY KEY,
	"multiplier" double precision NOT NULL
);
--> statement-breakpoint
CREATE INDEX "match_maps_match_idx" ON "match_maps" ("match_id");--> statement-breakpoint
CREATE INDEX "matches_scheduled_idx" ON "matches" ("scheduled_at");--> statement-breakpoint
CREATE UNIQUE INDEX "player_stats_map_player_uq" ON "player_stats" ("match_map_id","profile_id");--> statement-breakpoint
CREATE INDEX "profiles_email_idx" ON "profiles" ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "rsvps_match_player_uq" ON "rsvps" ("match_id","profile_id");--> statement-breakpoint
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_author_id_profiles_id_fkey" FOREIGN KEY ("author_id") REFERENCES "profiles"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "match_maps" ADD CONSTRAINT "match_maps_match_id_matches_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "match_maps" ADD CONSTRAINT "match_maps_map_id_maps_id_fkey" FOREIGN KEY ("map_id") REFERENCES "maps"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_opponent_id_opponents_id_fkey" FOREIGN KEY ("opponent_id") REFERENCES "opponents"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "player_stats" ADD CONSTRAINT "player_stats_match_map_id_match_maps_id_fkey" FOREIGN KEY ("match_map_id") REFERENCES "match_maps"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "player_stats" ADD CONSTRAINT "player_stats_profile_id_profiles_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "profiles"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "rsvps" ADD CONSTRAINT "rsvps_match_id_matches_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "rsvps" ADD CONSTRAINT "rsvps_profile_id_profiles_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "profiles"("id") ON DELETE CASCADE;