# FIX-UI-R5-F1: Cloudinary Contract and Sign-In Link

Date: 2026-12-17

## Root causes

The preceding backend response returned `overwrite` as a number while the
frontend schema required a boolean, causing valid signing responses from that
backend version to fail parsing before the Cloudinary request was sent. The
backend contract has since been refreshed to return a boolean. The frontend
schema now also validates the refreshed `kind` and `constraints.maxBytes`
fields, with image sizing driven by the signed `constraints.maxBytes`.

The confirmation-page links used `/`, which displayed the landing page without
opening authentication. The links now use `/?auth=signin`. The landing page
reads that query through `useSearchParams()` inside a `<Suspense>` boundary and
opens `AuthDialog` in its default Sign In mode.

## Cloudinary contract and serialization

`uploadSignatureSchema` now validates the documented `kind`, `cloudName`,
`apiKey`, `timestamp`, `signature`, `publicId`, `assetFolder`, `uploadPreset`,
boolean `overwrite`, `tags`, `allowedFormats`, `maxBytes`, and
`constraints.maxBytes` fields. `cloudName` remains optional so the uploader can
use `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` as the public-name fallback. The API
key and signature are obtained only from the sign response.

The browser upload sends exactly these `FormData` keys:

| FormData key | Source and serialization |
| --- | --- |
| `file` | Selected/resized image blob |
| `api_key` | `signature.apiKey` |
| `timestamp` | `String(signature.timestamp)` |
| `signature` | `signature.signature` |
| `public_id` | `signature.publicId` |
| `asset_folder` | `signature.assetFolder` |
| `upload_preset` | `signature.uploadPreset` |
| `overwrite` | `String(signature.overwrite)` (`"true"` / `"false"`) |
| `tags` | `signature.tags` |
| `allowed_formats` | `signature.allowedFormats` |

No extra unsigned fields are sent, and frontend environment access remains
limited to the public cloud-name fallback. Development diagnostics retain the
`[cloudinary-upload-failed]` event and `{ stage, httpStatus, message }` shape.
Schema failures expose only issue paths and codes; Cloudinary error messages
redact the response API key and signature. The translated user-facing failure
message remains unchanged.

## Sign-In URL and verification

The sign-in trigger is `/?auth=signin`. All "Back to Sign In" links in the
verification, password-reset, and legal placeholder pages use this target.
The route keeps its URL-independent shell static and places the query-reading
component behind Suspense, avoiding route-level request-time `searchParams`
access and build warnings.

Browser verification clicked "Back to sign in" from `/verify-email-verified`
at both 390x844 and 1280x800. Each landed at `/?auth=signin` with the Sign In
dialog and Username field visible. Component tests also verify the Sign In
dialog is open (not Sign Up mode) for the query trigger.

## Files changed by this implementation

- `src/app/page.tsx`
- `src/components/auth/AuthPages.tsx`
- `src/components/auth/AuthPages.test.tsx`
- `src/components/auth/LandingPage.tsx`
- `src/components/auth/LandingPage.test.tsx`
- `src/components/auth/LegalPlaceholder.tsx`
- `src/components/host/ImageUploader.tsx`
- `src/components/host/ImageUploader.test.tsx`
- `src/lib/api/schemas.ts`
- `src/lib/api/schemas.test.ts`
- `src/mocks/handlers.ts`
- `src/mocks/handlers.test.ts`
- `docs/implementation-log/FIX-UI-R5-F1-cloudinary-contract-and-signin-link.md`

## Commands and results

- `pnpm typecheck` — passed.
- `pnpm lint` — passed.
- `pnpm test` — passed, 54 files / 249 tests.
- `pnpm check:tokens` — passed.
- `pnpm check:i18n` — passed, 608 keys checked.
- `pnpm check:api-keys` — passed, 99 catalog keys checked.
- `pnpm build` — passed; `/` prerendered successfully with the Suspense
  boundary.
- `git diff --check -- .` — run for whitespace/conflict-marker validation.
- Browser check — Sign In link opened the expected dialog on mobile and desktop.

## Scope note

No backend files were edited for this frontend change. The refreshed
`docs/api-reference.md` is present as a modified worktree file and was read as
the contract source, but was not edited as part of this implementation. The
full worktree status also contains `../backend/...` paths; I did not modify
them and left them untouched.
