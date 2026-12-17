# FIX-UI-R3-F1: Formula Sanitization and Uploader

Date: 2026-12-17

## Root cause and findings

- The roster parser copied CSV/XLSX names into the preview without sanitizing
  formula prefixes. Validation normalized names later, so unsafe values could
  remain visible while editing.
- The frontend roster utility had drifted from the in-workspace backend-shared
  reference: it did not provide `sanitizeName`, `sanitizeCsvText`, CSV-cell
  protection, email normalization, or the backend validation result shape.
- The Cloudinary client sent the file, API key, timestamp, signature, public ID,
  asset folder, and upload preset, but omitted signed `overwrite`, `tags`, and
  `allowed_formats` fields documented in `docs/api-reference.md`.
- The group-logo input was nested in a label and had an accessible name, but
  lacked an explicit `htmlFor` / `id` association.

## Changes

- Aligned `src/lib/shared/roster.ts` with the copied backend shared roster API
  and validation behavior. Kept `normalizeRosterRow` as a frontend compatibility
  helper. Existing roster vectors are validated without modifying the vector
  file.
- Sanitized CSV/XLSX names during row mapping, preview edits, individual-member
  submission, Roster tab display/edit initialization, and chunk import
  payload construction. Sanitized-to-empty names are invalid and show the
  translated missing-name reason in the existing Red Ochre invalid-row style.
- Extended the upload-signature schema for all documented fields and send the
  complete signed parameter set in Cloudinary FormData.
- Kept the translated generic upload failure text. In non-production,
  Cloudinary errors log only response status and the parsed error message;
  credentials and FormData are not logged.
- Added an explicit accessible label association for uploader inputs,
  including the Group Logo uploader.

## Files changed

- `src/lib/shared/roster.ts`
- `src/lib/shared/roster.test.ts`
- `src/lib/roster/spreadsheet.ts`
- `src/lib/roster/spreadsheet.test.ts`
- `src/components/host/RosterImportStep.tsx`
- `src/components/host/RosterImportStep.test.tsx`
- `src/components/host/RosterTable.tsx`
- `src/components/host/RosterTable.test.tsx`
- `src/components/host/ImageUploader.tsx`
- `src/components/host/ImageUploader.test.tsx`
- `src/lib/api/schemas.ts`
- `src/lib/api/schemas.test.ts`
- `src/mocks/handlers.ts`
- `docs/implementation-log/FIX-UI-R3-F1-formula-sanitization-and-uploader.md`

## Translation keys

No new translation keys were needed. The existing localized required-name
validation messages and generic upload failure description are used; no raw
`roster.reason.*` keys are shown to users.

## Cloudinary FormData findings

The browser request now includes exactly these fields: `file`, `api_key`,
`timestamp`, `signature`, `public_id`, `asset_folder`, `upload_preset`,
`overwrite`, `tags`, and `allowed_formats`. The three previously omitted
signature inputs are forwarded from the sign response. The `maxBytes` response
field remains client-side only and is not included in FormData.

## Commands and results

- `pnpm typecheck` — passed.
- `pnpm lint` — passed.
- `pnpm test` — passed, 51 files / 224 tests.
- `pnpm check:tokens` — passed.
- `pnpm check:i18n` — passed, 605 keys checked.
- `pnpm check:api-keys` — passed, 98 catalog keys checked.
- `pnpm build` — passed on Next.js 16.4.5.

## Manual steps and open questions

- Re-run the browser verification with a roster CSV containing formula-prefixed
  names and with both candidate-photo and group-logo Cloudinary presets.
- No implementation questions remain. Deployed Cloudinary configuration and
  credentials were not inspected or changed.
