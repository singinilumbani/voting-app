# SYNC-B2: Roster

Date: 2026-12-10

## Goal

Implement D3 roster support for Restricted stations: shared validation, roster database fields, host roster endpoints, lock and rate limits, CSV safety, and complete the SB1 opening roster check.

## Files created

- `src/shared/roster/roster.ts`
- `src/shared/roster/roster.test.ts`
- `src/shared/roster/index.ts`
- `docs/test-vectors/roster-validation.json`
- `src/repositories/roster.repository.ts`
- `src/services/roster.service.ts`
- `src/services/roster.service.test.ts`
- `src/controllers/roster.controller.ts`
- `src/middleware/roster-service-lifecycle.ts`
- `src/db/migrations/0010_roster_members.sql`
- `docs/error-keys.md`
- `docs/implementation-log/SYNC-B2-roster.md`

## Files changed

- `src/db/schema/enums.ts`
- `src/db/schema/registered-voters.ts`
- `src/db/migrations/meta/_journal.json`
- `src/config/env.ts`
- `src/config/env.test.ts`
- `src/shared/messages.ts`
- `src/repositories/voting.repository.ts`
- `src/services/voting.service.ts`
- `src/routes/host-stations.ts`
- `src/app.ts`
- `src/container.ts`
- `src/core/types.ts`
- `src/core/express-locals.d.ts`
- `docs/api.md`

## Files deleted

- None.

## Decisions and deviations

- `ROSTER_MAX_MEMBERS` defaults to 2,500 and accepts a design ceiling of 50,000.
- Import and manual-add limits use existing database/Cloudflare rate-limit infrastructure: 20 import requests/hour and 120 manual additions/hour per host.
- The server accepts JSON rows only for roster imports; it adds no spreadsheet library and never parses spreadsheet binaries.
- Duplicate existing emails and duplicate batch emails are reported and never overwritten.
- Roster writes return `403 errors.roster.locked` outside DRAFT.
- Open/Public Poll stations return `409 errors.roster.notRestricted`.
- CSV cells use neutralized text and an apostrophe prefix for leading formula characters.
- The SB1 launch check now counts real roster rows through `StationRepository.countRosterMembers`.
- D4 dispatch fields are added now with token values null and `NOT_SENT`; dispatch itself is deferred to SB4.

## Commands run

- `pnpm db:generate` (interactive prompt could not run in the non-TTY shell; the roster migration was created directly as a new migration)
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`

## Test results

- `pnpm typecheck`: passed
- `pnpm lint`: passed
- `pnpm test`: 13 test files passed, 86 tests passed

## Manual steps

- Set `ROSTER_MAX_MEMBERS` to override the 2,500 default if required.
- Run `pnpm db:migrate` against the test database.
- Implement SB4 invitation dispatch and populate the new token/dispatch fields.
- Implement SB5 email-plus-token sign-in in place of temporary token-only Restricted entry.
- Review the migration snapshot gap: future `pnpm db:generate` may need a schema snapshot refresh.

## Open questions

- D3 says roster edits/deletes are DRAFT-only by default, while owner decision 7 says a host may edit/delete before voting opens even after invitations. This implementation follows DRAFT-only until D4 clarifies the final dispatch/open rule.
- `DUPLICATE_EXISTING` is represented as an invalid-row error code and is not included in the delta's field-level list; it is necessary for existing-member reporting.
