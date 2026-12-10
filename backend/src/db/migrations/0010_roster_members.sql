CREATE TYPE "public"."dispatch_status" AS ENUM('NOT_SENT', 'QUEUED', 'SENT', 'FAILED');--> statement-breakpoint
ALTER TABLE "registered_voters" ADD COLUMN "first_name" varchar(100);--> statement-breakpoint
ALTER TABLE "registered_voters" ADD COLUMN "last_name" varchar(100);--> statement-breakpoint
ALTER TABLE "registered_voters" ADD COLUMN "email" varchar(254);--> statement-breakpoint
ALTER TABLE "registered_voters" ADD COLUMN "voting_token_hash" text;--> statement-breakpoint
ALTER TABLE "registered_voters" ADD COLUMN "token_dispatched_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "registered_voters" ADD COLUMN "dispatch_status" "dispatch_status" DEFAULT 'NOT_SENT' NOT NULL;--> statement-breakpoint
ALTER TABLE "registered_voters" ADD COLUMN "dispatch_attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "registered_voters" ADD COLUMN "last_dispatch_error" text;--> statement-breakpoint
ALTER TABLE "registered_voters" ADD COLUMN "failed_login_attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "registered_voters" DROP COLUMN "token_hash";--> statement-breakpoint
ALTER TABLE "registered_voters" DROP COLUMN "failed_attempts";--> statement-breakpoint
ALTER TABLE "registered_voters" ALTER COLUMN "first_name" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "registered_voters" ALTER COLUMN "last_name" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "registered_voters" ALTER COLUMN "email" SET NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "registered_voters_station_email_unique" ON "registered_voters" USING btree ("polling_station_id","email");--> statement-breakpoint
CREATE INDEX "registered_voters_station_dispatch_status_idx" ON "registered_voters" USING btree ("polling_station_id","dispatch_status");--> statement-breakpoint
CREATE INDEX "registered_voters_station_token_hash_idx" ON "registered_voters" USING btree ("polling_station_id","voting_token_hash");--> statement-breakpoint
ALTER TABLE "registered_voters" ADD CONSTRAINT "registered_voters_voting_token_hash_format_check" CHECK ("voting_token_hash" IS NULL OR "voting_token_hash" ~ '^[0-9a-f]{64}$');
