# FIX-B4: Station Contract

Date: 2026-12-12

## Goal

Complete the v4 station contract: DRAFT-only station deletion, exact start-voting confirmation, `/s/:publicId` share links, v4 statuses and removal of legacy station features.

## Findings

- Station deletion was missing from the host route, controller and service/repository contract.
- Start-voting already warned with unsent counts but the controller/schema needed an exact confirm-only contract.
- Share-link construction already used `/s/:publicId`.
- Runtime code and final API docs already used v4 statuses; historical migration snapshots/build prompts retain old values for audit history.
- The legacy registration README was still present but no runtime registration module used it.

## Files created

- `src/services/station-contract.test.ts`
- `docs/implementation-log/FIX-B4-station-contract.md`

## Files changed

- `src/routes/host-stations.ts`
- `src/controllers/station.controller.ts`
- `src/services/station.service.ts`
- `src/services/station.repository.ts`
- `src/repositories/station.repository.ts`
- `src/shared/messages.ts`
- `src/modules/registration/README.md` removed
- `docs/api.md`
- `docs/error-keys.md`
- `docs/load-test-plan.md`
- `docs/build-prompts/copilot_backend_build_prompts.md`

## Decisions and deviations

- DRAFT station deletion calls the Cloudinary prefix helper but failures never block database deletion.
- Delete transaction removes email jobs, activity, cast votes, device records, roster, candidates, categories and the station.
- Start-voting warning call accepts no body/`{}`; confirmation requires `{ "confirm": true }`.
- Confirmation validates title, category/candidate completeness and Restricted roster size before opening.
- `/s/:publicId` is retained as the share-link path.

## Removed legacy artifacts

- Removed `src/modules/registration/README.md`.
- Added supersession notices to the legacy load-test plan and build prompts.
- Runtime routes/services no longer expose registration, approval, reissue, revoke or block-number endpoints.

## Commands run

- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`

## Test results

- `pnpm typecheck`: passed
- `pnpm lint`: passed
- `pnpm test`: passed, 24 test files and 138 tests

## Manual steps

- Verify DRAFT station deletion against staging and confirm the Cloudinary prefix may remain on purge failure for retry.
- Update frontend DELETE/confirm/start-voting calls.

## Open questions

- Historical migration snapshots and old build prompts are intentionally retained or marked superseded; they are not runtime status values.
