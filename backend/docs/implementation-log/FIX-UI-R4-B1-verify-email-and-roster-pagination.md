# FIX-UI-R4-B1: Verification, Roster Pagination and Upload Contract

Date: 2026-12-17

## Goal

Fix verification double-submit behavior, standardize roster pagination, and
verify the backend Cloudinary signed-upload response against the browser upload
contract.

## Database findings

Read-only `vote_app_dev` diagnostics for the most recent
`msiyawanthu+p14-*` host account found:

- `email_verified_at`: not null
- Verification token: used
- Verification token lifetime: approximately 24 hours
- Recent `host.verify_email` email jobs: `SENT`, no `last_error`, 0 attempts

No recipient address, token, hash, password, cookie or secret was printed.

## Verification diagnosis and fix

The configured verification TTL is 24 hours locally through the default
`EMAIL_VERIFICATION_TTL_HOURS=24`; `.env.local` has no override. The token is
generated as 32 random bytes, base64url-encoded, SHA-256 hashed, stored with a
timestamptz-compatible UTC `Date`, and included once in the link. The database
record shows a successful first verification approximately one minute after
signup.

The premature `/verification-link-expired` result was therefore consistent with
a second verification request reaching the API after the first request marked
the token used, not with a 24-hour TTL or UTC/CAT offset. The API previously
returned the generic invalid-token key on the used token.

The fix makes verification idempotent:

- A usable unexpired token is consumed once and marks the host verified.
- A second submission for the same consumed token returns HTTP `200` success
  when the associated host is already verified.
- Wrong and expired tokens still return `400
  errors.host_auth.verification_token_invalid`.
- Verification token timestamps and generated links are not rotated or
  rewritten by the email queue.

## Roster pagination contract

`GET /api/v1/host/stations/:stationId/roster` now accepts:

- `search`: optional text filter
- `dispatchStatus`: optional `NOT_SENT | QUEUED | SENT | FAILED`
- `hasVoted`: optional `true | false`
- `page`: positive integer, default `1`
- `pageSize`: positive integer, default `50`, maximum `200`

The response now includes `members`, `counts`, `total`, `page`, and `pageSize`.
The SQL query applies `LIMIT` and `OFFSET`, and `counts.total` plus `total`
count rows matching the current search/filter. The existing `counts` keys
remain: `notSent`, `queued`, `sent`, `failed`, and `voted`.

## Cloudinary sign check

The signed parameter set is:

- `public_id`
- `asset_folder`
- `upload_preset`
- `overwrite`
- `tags`
- `allowed_formats`
- `timestamp`

The signature uses alphabetical key/value parameters and is not affected by
`file`, `cloud_name`, `resource_type`, `api_key`, or `signature`.

The response now exposes `overwrite: 1` and both `maxBytes` and
`constraints: { maxBytes: 2097152 }`. This avoids a boolean/string mismatch
where a browser posting `overwrite=true` could differ from a signature calculated
with `overwrite=1`.

No backend signing mismatch remains in the audited parameter set. Live failure
may still involve console presets, unsigned-upload settings, account mismatch,
or browser network behavior and must remain a manual Cloudinary console check.

## Files changed

- `src/services/host-auth.service.ts`
- `src/services/host-auth.repository.ts`
- `src/repositories/host-auth.repository.ts`
- `src/services/host-auth.service.test.ts`
- `src/controllers/roster.controller.ts`
- `src/services/roster.service.ts`
- `src/repositories/roster.repository.ts`
- `src/services/roster.service.test.ts`
- `src/services/cloudinary.service.ts`
- `src/services/cloudinary.service.test.ts`
- `docs/api.md`
- `docs/implementation-log/FIX-UI-R4-B1-verify-email-and-roster-pagination.md`

## Commands run

- Read-only database diagnostic for the sanitized verification state
- `pnpm keys:list`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- `git status --short`

## Test results

- `pnpm keys:list`: 99 catalog keys, 99 thrown keys, 0 missing, 0 unused
- `pnpm typecheck`: passed
- `pnpm lint`: passed
- `pnpm test`: 29 test files, 164 tests passed
- Verification tests cover malformed/wrong/expired tokens and idempotent
  double submission.
- Roster tests cover pagination fields and filtered/multi-page list behavior.
- Cloudinary tests cover signed staging parameters, constraints and both presets.
