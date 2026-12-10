ALTER TABLE "email_jobs" ADD COLUMN "station_id" uuid;--> statement-breakpoint
ALTER TABLE "email_jobs" ADD CONSTRAINT "email_jobs_station_id_polling_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "polling_stations"("id") ON DELETE cascade;
