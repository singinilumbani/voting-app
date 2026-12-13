# FIX-B6: Cloudinary Architecture Verification

Date: 2026-12-12

## Goal

Verify and close gaps in the SB5 Cloudinary implementation for D8.

## Findings

- SB5 was run; signing, promotion, staging purge and prefix purge helpers existed.
- Candidate promotion now uses the signing UUID as the deterministic candidate public-ID leaf.
- No runtime full-image URL fields or per-asset cleanup queue remain.
- Staging purge is invoked in the midnight account-lifecycle run and in the local run-all path.
- DRAFT station deletion, retention and account deletion call prefix purge; helper failure is non-blocking.

## Files changed

- `src/services/station.service.ts`
- `src/services/cloudinary.service.test.ts`
- `src/services/station-contract.test.ts`
- `docs/project-specification.md`
- `docs/build-prompts/copilot_backend_build_prompts.md`
- `docs/DEPLOYMENT.md`
- `docs/api.md`

## Files created

- `docs/implementation-log/FIX-B6-cloudinary.md`

## Decisions and deviations

- Candidate UUID is taken from the staging public-ID leaf to keep upload and candidate deterministic.
- Historical migration snapshots and applied migrations are retained as history; no migration fields were rewritten.
- Admin API purge remains retryable and non-blocking.

## Commands run

- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`

## Test results

- `pnpm typecheck`: passed
- `pnpm lint`: passed
- `pnpm test`: 26 test files passed, 146 tests passed

## Manual steps

- Complete Cloudinary console presets/named transformations.
- Verify live Admin API folder delete and prefix pagination.
- Configure `CLOUDINARY_ENV_PREFIX` and `CLOUDINARY_UPLOAD_FOLDER`.

## Open questions

- Live Cloudinary folder-delete semantics remain provider-account-dependent.
