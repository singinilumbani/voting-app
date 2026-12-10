# SYNC-B5: Cloudinary

Date: 2026-12-10

## Goal

Implement D8: signed staging uploads, candidate/logo promotion, staging purge, election-prefix purge, public-ID-only media fields, and delivery documentation.

## Files created

- `src/services/cloudinary.service.ts`
- `src/services/cloudinary.service.test.ts`
- `src/db/migrations/0013_cloudinary_public_ids.sql`
- `docs/implementation-log/SYNC-B5-cloudinary.md`

## Files changed

- `src/config/env.ts`
- `src/config/env.test.ts`
- `src/db/schema/candidates.ts`
- `src/db/schema/polling-stations.ts`
- `src/controllers/station.controller.ts`
- `src/routes/host-stations.ts`
- `src/services/station.service.ts`
- `src/services/voting.service.ts`
- `src/services/voting-d4.test.ts`
- `src/services/analytics.service.ts`
- `src/services/analytics.repository.ts`
- `src/shared/schemas.ts`
- `src/shared/messages.ts`
- `src/container.ts`
- `src/modules/jobs/runner.ts`
- `src/modules/jobs/jobs.ts`
- `src/services/host-auth.service.ts`
- `.env.example`
- `.dev.vars.example`
- `wrangler.toml`
- `docs/api.md`
- `docs/error-keys.md`
- `docs/DEPLOYMENT.md`
- `docs/spec-sync/frontend-handoff.md`

## Files deleted

- No earlier per-asset Cloudinary cleanup queue existed in the inspected code, so no table or queue migration was needed.

## Decisions and deviations

- The existing signing endpoint remains `POST /api/v1/host/stations/:stationId/uploads/sign`.
- Signed staging public IDs use `{env}/staging/{host_id}/{draft_session_id}/{candidate_uuid}` or `.../logo`.
- Signed parameters include `public_id`, `asset_folder`, `upload_preset`, `overwrite`, `tags`, `timestamp`, and `allowed_formats`.
- Candidate and logo records store only `cloudinary_public_id` or `logo_public_id`.
- Cloudinary failures do not block database candidate/logo or account deletion updates.
- Prefix purge retries occur on the next retention run because the database and Cloudinary prefix are not atomically removed.

## Cloudinary API formats

- Rename: verified documentation, `POST https://api.cloudinary.com/v1_1/<cloud_name>/image/rename` with signed form fields `from_public_id`, `to_public_id`, `overwrite`, `timestamp`, `api_key`, `signature`.
- List staging resources: Admin API `GET https://api.cloudinary.com/v1_1/<cloud_name>/resources/image/upload?prefix=<prefix>&max_results=<n>&next_cursor=<cursor>` with Basic authentication.
- Delete resources by prefix: `DELETE https://api.cloudinary.com/v1_1/<cloud_name>/resources/image/upload` with form `prefix=<prefix>&invalidate=true&next_cursor=<cursor>` and Basic authentication.
- Delete folder: `DELETE https://api.cloudinary.com/v1_1/<cloud_name>/folders/<full-folder-path>` with Basic authentication.
- Daily staging purge is wired to the existing midnight account-lifecycle Cron and also to run-all/retention paths.

The exact live account behavior and folder response semantics are UNVERIFIED until account console setup and a mocked or staging call can confirm them.

## Manual console setup

- Enable Dynamic Folder Mode.
- Disable unsigned uploads.
- Disable Automatic Backup.
- Enable Strict Transformations.
- Create `candidate_photo_signed` and `host_branding_signed` signed presets.
- Configure candidate format `jpg,png,webp`, overwrite, and incoming transformation `c_limit,w_800,h_800,q_auto:good`.
- Create `ballot_card_thumb` and `ballot_card_placeholder` named transformations.

## Commands run

- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`

No `pnpm keys:list` script exists.

## Test results

- `pnpm typecheck`: passed
- `pnpm lint`: passed
- `pnpm test`: 18 test files passed, 108 tests passed

## Manual steps

- Set Cloudinary cloud name, API key and API secret.
- Set `CLOUDINARY_ENV_PREFIX` and `CLOUDINARY_UPLOAD_FOLDER`.
- Complete the Cloudinary console setup listed above.
- Run `pnpm db:migrate`.
- Verify staging and prefix deletion against a test Cloudinary account.

## Open questions

- Live Cloudinary folder deletion semantics and delete-by-prefix pagination are UNVERIFIED in this environment; mocked tests cover request paths and failure behavior.
- Dynamic Folder Mode and Strict Transformations must be enabled manually.
