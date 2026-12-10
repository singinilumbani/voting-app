CREATE TYPE "public"."email_job_kind" AS ENUM('HOST', 'INVITATION');--> statement-breakpoint
CREATE TYPE "public"."email_job_status" AS ENUM('QUEUED', 'SENDING', 'SENT', 'FAILED');--> statement-breakpoint
CREATE TYPE "public"."email_provider" AS ENUM('BREVO', 'RESEND', 'MAILJET', 'CONSOLE');--> statement-breakpoint
CREATE TABLE "email_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "email_job_kind" NOT NULL,
	"recipient_reference" varchar(320) NOT NULL,
	"template_key" varchar(100) NOT NULL,
	"encrypted_payload" text,
	"priority" integer DEFAULT 1 NOT NULL,
	"status" "email_job_status" DEFAULT 'QUEUED' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_error" varchar(100),
	"lease_until" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "email_provider_keys" (
	"id" varchar(100) PRIMARY KEY NOT NULL,
	"provider" "email_provider" NOT NULL,
	"daily_limit" integer NOT NULL,
	"sent_in_window" integer DEFAULT 0 NOT NULL,
	"window_started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"cooldown_until" timestamp with time zone,
	"enabled" boolean DEFAULT true NOT NULL
);--> statement-breakpoint
