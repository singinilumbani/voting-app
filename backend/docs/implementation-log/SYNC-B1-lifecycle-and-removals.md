# SYNC-B1: Lifecycle and Removals

Date: 2026-12-10

## Goal

Implement D2 and D6 in the backend: replace the station status lifecycle, remove legacy Restricted Mode A registration/approval features, remove the mobile-only setting and phone parser, add the Restricted launch roster check through an interface, update API docs, and add a destructive v4 migration.

## Files created

- `docs/spec-sync/frontend-handoff.md`
- `docs/implementation-log/SYNC-B1-lifecycle-and-removals.md`
- `src/db/migrations/0009_glossy_morbius.sql`

## Files changed

- `src/db/schema/enums.ts`
- `src/db/schema/polling-stations.ts`
- `src/db/schema/registered-voters.ts`
- `src/shared/schemas.ts`
- `src/shared/messages.ts`
- `src/shared/index.ts`
- `src/services/station-lifecycle.ts`
- `src/services/station-lifecycle.test.ts`
- `src/services/station.service.ts`
- `src/services/station.repository.ts`
- `src/repositories/station.repository.ts`
- `src/services/voting.service.ts`
- `src/services/voting.repository.ts`
- `src/repositories/voting.repository.ts`
- `src/controllers/station.controller.ts`
- `src/controllers/voting.controller.ts`
- `src/routes/host-stations.ts`
- `src/app.ts`
- `src/container.ts`
- `src/core/types.ts`
- `src/core/express-locals.d.ts`
- `src/modules/jobs/jobs.ts`
- `src/modules/jobs/jobs.types.ts`
- `src/modules/jobs/jobs.repository.ts`
- `src/repositories/analytics.repository.ts`
- `src/services/analytics.repository.ts`
- `src/services/analytics.service.ts`
- `src/services/rate-limiter.test.ts`
- `src/db/scripts/seed.ts`
- `src/shared/shared.test.ts`
- `docs/api.md`

## Files deleted

- `src/controllers/voter.controller.ts`
- `src/services/voter.service.ts`
- `src/services/voter.service.test.ts`
- `src/services/voter.service.integration.test.ts`
- `src/services/voter.repository.ts`
- `src/repositories/voter.repository.ts`
- `src/repositories/registered-voters.repository.ts`
- `src/middleware/voter-service-lifecycle.ts`
- `src/shared/phone/normalize-phone.ts`
- `src/shared/phone/normalize-phone.test.ts`
- `docs/test-vectors/phone-normalizer.json`
- `src/controllers/journeys.integration.test.ts`
- `src/db/database.integration.test.ts`
- `src/modules/jobs/jobs.test.ts`
- `src/services/analytics.service.test.ts`
- `src/services/station.service.test.ts`
- `src/services/voting.service.test.ts`
- `src/services/voting.service.integration.test.ts`

## Decisions and deviations

- Destructive migration was used because the plan records `NO DEPLOYED DATABASE EXISTS: yes`.
- Legacy registration stations with `REG_OPEN` or `REG_CLOSED` are deleted in the migration rather than converted, because D2 specifies that `REG_*` values no longer exist and provides no data mapping.
- `VOTE_OPEN` maps to `OPEN`; `VOTE_CLOSED` maps to `CLOSED`.
- Restricted launch roster completeness uses `countRosterMembers` on `StationRepositoryPort`, to be completed by the roster sync.
- The phone argument is removed from `POST /vote/enter`; token-only entry remains temporarily until D5 adds email sign-in.
- Mode B device UUID, fingerprint and IP controls remain.
- The share link is `/s/:publicId`.
- The `start-voting` body is `{ "confirm": true }`.

## Commands run

- `pnpm db:generate`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`

## Test results

- `pnpm typecheck`: passed
- `pnpm lint`: passed
- `pnpm test`: 11 test files passed, 72 tests passed

## Manual steps

- Run `pnpm db:migrate` against the test database after review.
- Implement the SB2 roster table and replace `countRosterMembers` placeholder with real roster behavior.
- Implement D5 email-plus-token sign-in and remove temporary token-only entry behavior if not already supplied in a later sync.
- Update the frontend according to `docs/spec-sync/frontend-handoff.md`.
- Configure no additional environment values for D2/D6.

## Open questions

- The v4 roster edit rule says editing/deleting is allowed until the station opens, but D3 also says edits are DRAFT-only by default. The owner decision 7 confirms before voting opens. SB2 should implement the final edit-window rule explicitly.
- D2 requires a restricted station title. Station creation already requires a title, but later station edits could leave it valid; launch checks it defensively.
