# FIX-UI-R3-B1: Formula Sanitization and Upload Check

Date: 2026-12-17

## Goal

Close the roster formula-injection gap across import, manual add, edit and CSV
exports, and audit the Cloudinary signed-upload parameter contract.

## Exact sanitization fixes

- `sanitizeName` now removes control characters and repeats leading whitespace
  plus `=`, `+`, `-`, and `@` removal.
- It returns an empty string for prefixes containing only formula characters,
  such as `===`, so roster validation emits `MISSING_FIRST_NAME` or
  `MISSING_LAST_NAME`.
- `sanitizeCsvText` applies the same repeated leading-prefix stripping to CSV
  text. It is used by roster and analytics CSV exports.
- Roster import, manual add and edit all call `validateRosterRow`, so their stored
  names use the sanitized values.
- CSV exporters quote fields and double embedded quotes. Roster CSV uses CRLF;
  analytics CSV uses CRLF and the shared formula protection.

## Cloudinary sign audit

The signing builder signs:

- `public_id`
- `asset_folder`
- `upload_preset`
- `overwrite`
- `tags`
- `allowed_formats`
- `timestamp`

The response now exposes `overwrite`, `tags`, and `allowedFormats` alongside
`publicId`, `assetFolder`, `uploadPreset`, and `timestamp`. The browser upload
must post the corresponding snake_case parameters plus `api_key`, `signature`,
and `file`. `cloud_name` and `resource_type` are excluded from the signature.

No genuine backend parameter-format mismatch was found. The staging public ID
remains `{env}/staging/{host_id}/{draft_session_id}/{candidate_uuid|logo}`, and
`asset_folder` mirrors below `CLOUDINARY_UPLOAD_FOLDER`. The remaining
browser/console checks are:

- the browser posts exactly the signed parameters and does not add an
  unexpected extra parameter;
- `candidate_photo_signed` and `host_branding_signed` exist as signed presets;
- unsigned uploads are disabled;
- Dynamic Folder Mode and Strict Transformations match the console setup;
- the browser receives the Cloudinary cloud name/API key and does not upload to
  a different account.

## Files changed

- `src/shared/roster/roster.ts`
- `src/shared/roster/roster.test.ts`
- `src/services/roster.service.test.ts`
- `src/services/analytics.service.ts`
- `src/services/analytics-d9-d11.test.ts`
- `src/services/cloudinary.service.ts`
- `src/services/cloudinary.service.test.ts`
- `docs/test-vectors/roster-validation.json`
- `docs/api.md`
- `docs/implementation-log/FIX-UI-R3-B1-formula-sanitization-and-upload-check.md`

## Commands run

- `pnpm keys:list`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- `git status --short`

## Test results

- `pnpm keys:list`: 99 catalog keys, 99 thrown keys, 0 missing, 0 unused
- `pnpm typecheck`: passed
- `pnpm lint`: passed
- `pnpm test`: 29 test files, 162 tests passed
- Formula tests cover repeated prefixes, `===` missing-name outcomes, roster
  import/add/edit storage, roster CSV export and analytics CSV export.
- Cloudinary tests cover both staging presets, public IDs, asset folders,
  overwrite, tags, allowed formats and maximum upload size.
