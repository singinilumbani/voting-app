ALTER TABLE "candidates" ADD COLUMN "cloudinary_public_id" text;--> statement-breakpoint
ALTER TABLE "candidates" DROP COLUMN "cloudinary_image_url";--> statement-breakpoint
ALTER TABLE "polling_stations" ADD COLUMN "logo_public_id" text;
