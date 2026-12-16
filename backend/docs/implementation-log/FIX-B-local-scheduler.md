# FIX-B: Local Node scheduler

- **Date:** 2026-12-16
- **Goal:** Automatically process queued email and due station transitions during local Node development, without changing Cloudflare Worker scheduling.
- **Files created:** `src/modules/jobs/local-scheduler.ts`, `src/modules/jobs/local-scheduler.test.ts`, this implementation log.
- **Files changed:** `src/server.ts`, `src/config/env.ts`, `src/config/env.test.ts`, `src/services/email-dispatcher.test.ts`, `.env.example`, `docs/DEVELOPMENT.md`.
- **Configuration added:** `ENABLE_LOCAL_SCHEDULER` (defaults to true only in development; enabling it in staging/production is rejected) and `LOCAL_QUEUE_POLL_INTERVAL_MS` (defaults to 5000; minimum 1000).
- **Scheduler behavior:** Node `server.ts` starts a one-second delayed startup tick and then polls on the configured interval. Each run processes the same station-tick and email-queue work as the Worker’s minutely cron. Overlapping ticks are skipped; errors are logged with a safe error code; shutdown clears timers and awaits in-flight work.
- **Worker behavior:** `src/worker.ts` and `wrangler.toml` were not changed.

## Commands and results

- `pnpm --dir L:\voting-app\backend exec vitest run src/config/env.test.ts src/modules/jobs/local-scheduler.test.ts` — 15 tests passed.
- `pnpm --dir L:\voting-app\backend run typecheck` — passed.
- `pnpm --dir L:\voting-app\backend run lint` — passed.
- `pnpm --dir L:\voting-app\backend run test` — 28 files and 155 tests passed.
- `pnpm --dir L:\voting-app\backend dev` — restarted and left running on port 8787; startup logs confirmed the local scheduler started with a 5000 ms interval and subsequent station/queue ticks completed.
- `GET http://127.0.0.1:8787/api/v1/health` — HTTP 200.
- Effective local configuration was checked without printing secret values; the scheduler is enabled, email verification is enabled, the payload secret is configured, and one Brevo key is present.

## Email job verification

The existing host verification job was observed as `SENT` with no `last_error`; `pnpm jobs:run` was not run. The job was already `SENT` by the time the final clean server restart reached its first tick, which reported zero jobs sent. The database row has no sent timestamp, so the exact process that dispatched that specific job cannot be established from available state. The new scheduler is running and polling automatically; no additional email was triggered to avoid sending a duplicate.
