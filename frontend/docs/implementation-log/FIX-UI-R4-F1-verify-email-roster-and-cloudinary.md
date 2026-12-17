# FIX-UI-R4-F1: Verification, Roster, and Cloudinary Contract Closure

Date: 2026-12-17

## `/verify-email` root cause

The verification page started the request from `useEffect` with no single-flight
guard. In React Strict Mode, dev effect setup can run twice for the same mount.
The first request consumed the verification token and the second request reached
the invalid/expired branch, causing a false redirect to
`/verification-link-expired`.

The page now retains one promise per token in a ref for the lifetime of the
mount/session, so Strict Mode setup/cleanup/setup shares the first verification
request. Success and already-verified responses route to
`/verify-email-verified`. Only the explicit invalid or expired API error keys
route to `/verification-link-expired`. Network and HTTP/server failures stay on
the verification page with a translated retryable banner.

The route reads the `token` query parameter as a string, encodes it once with
`URLSearchParams`, and uses `GET /api/v1/host/auth/verify-email`. The response
continues to use the documented status-key Zod shape.

## Roster pagination alignment

`rosterResponseSchema` now matches the refreshed API shape:

- `members`
- `counts.total`
- `counts.notSent`
- `counts.queued`
- `counts.sent`
- `counts.failed`
- `counts.voted`
- top-level `total`
- top-level `page`
- top-level `pageSize`

The Roster table renders the new station-wide `countVoted` value and uses the
documented top-level pagination fields. The API client already supported
`search`, `dispatchStatus`, `hasVoted`, `page`, and `pageSize`; it remains
bounded to the documented query parameters. MSW now applies `hasVoted`,
dispatch-status, and search filters and returns the station-wide `counts.voted`
value plus filtered top-level `total`.

## Cloudinary FormData audit

The direct browser upload maps all signed parameters to Cloudinary's exact
snake_case fields:

- `public_id`
- `asset_folder`
- `upload_preset`
- `overwrite`
- `tags`
- `allowed_formats`
- `timestamp`
- `api_key`
- `signature`
- `file`

No camelCase parameter names are sent. `apiKey` and `signature` are read only
from the `/uploads/sign` response. `cloudName` is read from that response with
`NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` as the documented public-name fallback.
No frontend API key or secret is read or logged.

Development errors use exactly one sanitized
`console.error("[cloudinary-upload-failed]", { stage, httpStatus, message })`
shape. Cloudinary HTTP failures parse only `error.message`; network failures use
`httpStatus: null`; missing signed fields use the `missing_field` stage.
The console payload never contains API keys, signatures, FormData values, or
verification tokens.

## Files changed

- `src/components/auth/AuthPages.tsx`
- `src/components/auth/AuthPages.test.tsx`
- `src/lib/api/auth.ts`
- `src/lib/env.ts`
- `src/lib/api/schemas.ts`
- `src/lib/api/schemas.test.ts`
- `src/mocks/handlers.ts`
- `src/components/host/RosterTable.tsx`
- `src/components/host/RosterTable.test.tsx`
- `src/components/host/DispatchPanel.test.tsx`
- `src/components/host/ImageUploader.tsx`
- `src/components/host/ImageUploader.test.tsx`
- `src/locales/en.json`
- `docs/implementation-log/FIX-UI-R4-F1-verify-email-roster-and-cloudinary.md`

## Commands and results

- `pnpm typecheck` — passed.
- `pnpm lint` — passed.
- `pnpm test` — passed, 52 files / 234 tests.
- `pnpm check:tokens` — passed.
- `pnpm check:i18n` — passed, 608 keys checked.
- `pnpm check:api-keys` — passed, 99 catalog keys checked.
- `pnpm build` — passed on Next.js 16.4.5.
- `git diff --check` — passed.

## Test coverage

Added/updated verification tests for Strict Mode single submission, valid and
already-verified success routing, invalid/expired routing, and network/500
retryable states. Roster schema tests cover empty, single-page, multi-page,
filtered, and voted-count shapes. Image uploader tests cover exact signed
snake_case FormData fields, `400` Cloudinary response logging, network failure
logging, and secret/non-secret exclusion.
