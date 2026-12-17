# FIX-UI-R5-B1: Cloudinary sign contract

Date: 2026-12-17

## Goal

Correct the upload-sign response and signature serialization so the `overwrite`
value accepted by the frontend is also the exact value signed for Cloudinary.

## Findings and fix

The service previously exposed `overwrite` as numeric `1` and signed
`overwrite=1`. The public DTO now exposes the boolean `true`, and the signing
parameter map uses that same boolean; template-string serialization therefore
signs `overwrite=true`. The browser must append that value as the string
`"true"` to `FormData`.

The signed parameters remain alphabetically ordered and are:
`allowed_formats`, `asset_folder`, `overwrite`, `public_id`, `tags`, `timestamp`,
and `upload_preset`. Values are serialized as strings, comma-delimited tags and
formats remain single strings, and pairs are joined with `&` before appending
the Cloudinary API secret. `file`, `cloud_name`, `resource_type`, `api_key`, and
`signature` are excluded. Both upload presets use the same signed fields; the
deployment reference describes signed mode, the accepted image formats, and
overwrite enabled for each preset.

The response retains numeric `timestamp`, string `tags` and `allowedFormats`,
and `constraints: { maxBytes: 2097152 }`. It returns `cloudName` and `apiKey`,
but never `apiSecret` or `api_secret`.

The trusted proxy configuration names are `TRUSTED_PROXY` and
`PROXY_SHARED_SECRET`.

## Files changed

- `src/services/cloudinary.service.ts` — boolean DTO and signed value.
- `src/services/cloudinary.service.test.ts` — both presets, response field checks,
  and recomputed SHA-1 signature assertion.
- `src/controllers/station-upload-sign.integration.test.ts` — authenticated
  route contract checks for candidate photo and host branding.
- `docs/api.md` — exact response schema and `FormData`/signature serialization.
- `docs/implementation-log/FIX-UI-R5-B1-cloudinary-sign-contract.md` — this log.

## Commands run and results

- `git branch --show-current` — `fix/ambiguity-fixes`.
- `pnpm exec vitest run src/services/cloudinary.service.test.ts src/controllers/station-upload-sign.integration.test.ts`
  — passed, 2 test files and 10 tests.
- `pnpm keys:list` — passed; 99 catalog keys, 99 thrown keys, 0 unused, 0 missing.
- `pnpm routes:list` — not run; no `routes:list` script is defined in
  `package.json`.
- `pnpm typecheck` — passed.
- `pnpm lint` — passed.
- `pnpm test` — passed, 30 test files and 166 tests.
- `git diff --check` — passed; Git reported only a line-ending conversion
  warning for `docs/error-keys.md`.
- `git status --short` — backend-scoped paths only; no path begins with `../`.

## Manual steps

- Verify in the Cloudinary console that both named presets remain in signed
  mode, allow `jpg,png,webp`, and permit overwrites.
- No production configuration changes are required.

## Open questions

- None for the backend contract. The live Cloudinary console configuration was
  not accessible during this code change.
