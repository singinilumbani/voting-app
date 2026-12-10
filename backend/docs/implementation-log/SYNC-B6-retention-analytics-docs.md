# SYNC-B6: Retention, Analytics and Documentation

Date: 2026-12-10

## Goal

Implement D9 and D11 and complete the backend v4 documentation: retention range, temporary purge dates, raw-data deletion, Restricted turnout and invitation counts, final API docs, security docs and ambiguity resolutions.

## Files created

- `src/db/migrations/0014_retention_v4.sql`
- `src/modules/jobs/retention-d9.test.ts`
- `src/services/analytics-d9-d11.test.ts`
- `docs/implementation-log/SYNC-B6-retention-analytics-docs.md`

## Files changed

- `src/config/env.ts`
- `src/config/env.test.ts`
- `src/db/schema/email-jobs.ts`
- `src/db/migrations/meta/_journal.json`
- `src/modules/jobs/jobs.ts`
- `src/modules/jobs/jobs.repository.ts`
- `src/modules/jobs/jobs.types.ts`
- `src/services/host-auth.service.ts`
- `src/services/host-auth.service.test.ts`
- `src/services/email.service.ts`
- `src/services/invitation.service.ts`
- `src/repositories/analytics.repository.ts`
- `src/services/analytics.repository.ts`
- `src/services/analytics.service.ts`
- `src/worker-configuration.d.ts`
- `.env.example`
- `.dev.vars.example`
- `wrangler.toml`
- `docs/api.md`
- `docs/DEPLOYMENT.md`
- `docs/security-checklist.md`
- `docs/Backend_ambiguities.md`
- `docs/spec-sync/frontend-handoff.md`
- `docs/DEVELOPMENT.md`
- `docs/implementation-log/M10-scheduler-jobs.md`

## Files deleted

- None.

## Decisions and deviations

- `RETENTION_DAYS` now defaults to 4 and validates only 3–5.
- Temporary account purge dates use `RETENTION_DAYS`.
- Retention purges roster members, devices and station-linked email jobs for temporary, pay-per-use and non-premium/free stations.
- Cast-vote rows remain unlinked and anonymized aggregates remain available.
- Cloudinary election-prefix purge is separate and retried after database purge failure.
- Restricted analytics turnout is `has_voted roster members / roster size`.
- Restricted analytics includes sent, queued, failed and not-sent invitation counts.
- Approval, registration and voter-cap fields are absent from Restricted analytics snapshots.
- Public Poll analytics behavior remains unchanged.

## Commands run

- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`

No `pnpm keys:list` script exists. No route-inventory script is configured.

## Test results

- `pnpm typecheck`: passed
- `pnpm lint`: passed
- `pnpm test`: 20 test files passed, 112 tests passed

## Manual steps

- Set `RETENTION_DAYS` to 3, 4 or 5.
- Run `pnpm db:migrate`.
- Verify temporary-account purge dates and Cloudinary prefix deletion in staging.
- Refresh the frontend with [frontend-handoff.md](./../spec-sync/frontend-handoff.md).

## Open questions

- Exact Cloudinary prefix purge success/failure behavior remains account-dependent; the backend leaves the prefix retryable.
- Premium long-term stations remain archived without raw member/queue purging.
