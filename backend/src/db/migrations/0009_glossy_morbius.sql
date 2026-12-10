ALTER TABLE "polling_stations" DROP CONSTRAINT "polling_stations_voter_cap_check";--> statement-breakpoint
ALTER TABLE "registered_voters" DROP CONSTRAINT "registered_voters_ip_hash_format_check";--> statement-breakpoint
ALTER TABLE "registered_voters" DROP CONSTRAINT "registered_voters_device_fingerprint_hash_format_check";--> statement-breakpoint
DROP INDEX IF EXISTS "polling_stations_registration_end_idx";--> statement-breakpoint
DROP INDEX IF EXISTS "polling_stations_vote_end_idx";--> statement-breakpoint
DROP INDEX IF EXISTS "polling_stations_retention_idx";--> statement-breakpoint
ALTER TABLE "activity_log" ALTER COLUMN "event_type" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."activity_event";--> statement-breakpoint
CREATE TYPE "public"."activity_event" AS ENUM('CANDIDATE_ADDED', 'CANDIDATE_EDITED');--> statement-breakpoint
ALTER TABLE "activity_log" ALTER COLUMN "event_type" SET DATA TYPE "public"."activity_event" USING "event_type"::"public"."activity_event";--> statement-breakpoint
ALTER TABLE "polling_stations" ALTER COLUMN "status" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "polling_stations" ALTER COLUMN "status" SET DATA TYPE text USING "status"::text;--> statement-breakpoint
UPDATE "polling_stations" SET "status" = 'OPEN' WHERE "status" = 'VOTE_OPEN';--> statement-breakpoint
UPDATE "polling_stations" SET "status" = 'CLOSED' WHERE "status" = 'VOTE_CLOSED';--> statement-breakpoint
DELETE FROM "polling_stations" WHERE "status" IN ('REG_OPEN', 'REG_CLOSED');--> statement-breakpoint
DROP TYPE "public"."station_status";--> statement-breakpoint
CREATE TYPE "public"."station_status" AS ENUM('DRAFT', 'OPEN', 'CLOSED', 'ARCHIVED', 'CANCELLED');--> statement-breakpoint
ALTER TABLE "polling_stations" ALTER COLUMN "status" SET DEFAULT 'DRAFT'::"public"."station_status";--> statement-breakpoint
ALTER TABLE "polling_stations" ALTER COLUMN "status" SET DATA TYPE "public"."station_status" USING "status"::"public"."station_status";--> statement-breakpoint
DROP INDEX "registered_voters_station_phone_unique";--> statement-breakpoint
DROP INDEX "registered_voters_station_approval_status_idx";--> statement-breakpoint
CREATE INDEX "polling_stations_vote_end_idx" ON "polling_stations" USING btree ("vote_ends_at") WHERE "polling_stations"."status" = 'OPEN' AND "polling_stations"."vote_ends_at" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "polling_stations_retention_idx" ON "polling_stations" USING btree ("closed_at") WHERE "polling_stations"."status" = 'CLOSED' AND "polling_stations"."closed_at" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "polling_stations" DROP COLUMN "mobile_only";--> statement-breakpoint
ALTER TABLE "polling_stations" DROP COLUMN "voter_cap";--> statement-breakpoint
ALTER TABLE "polling_stations" DROP COLUMN "registration_duration_hours";--> statement-breakpoint
ALTER TABLE "polling_stations" DROP COLUMN "reg_starts_at";--> statement-breakpoint
ALTER TABLE "polling_stations" DROP COLUMN "reg_ends_at";--> statement-breakpoint
ALTER TABLE "registered_voters" DROP COLUMN "full_name";--> statement-breakpoint
ALTER TABLE "registered_voters" DROP COLUMN "phone_number";--> statement-breakpoint
ALTER TABLE "registered_voters" DROP COLUMN "approval_status";--> statement-breakpoint
ALTER TABLE "registered_voters" DROP COLUMN "rejection_reason";--> statement-breakpoint
ALTER TABLE "registered_voters" DROP COLUMN "registration_attempts";--> statement-breakpoint
ALTER TABLE "registered_voters" DROP COLUMN "blocked";--> statement-breakpoint
ALTER TABLE "registered_voters" DROP COLUMN "device_fingerprint_hash";--> statement-breakpoint
ALTER TABLE "registered_voters" DROP COLUMN "client_device_uuid";--> statement-breakpoint
ALTER TABLE "registered_voters" DROP COLUMN "ip_hash";--> statement-breakpoint
ALTER TABLE "registered_voters" DROP COLUMN "flag_reason";--> statement-breakpoint
ALTER TABLE "registered_voters" DROP COLUMN "registered_at";--> statement-breakpoint
ALTER TABLE "registered_voters" DROP COLUMN "approved_at";--> statement-breakpoint
DROP TYPE "public"."approval_status";