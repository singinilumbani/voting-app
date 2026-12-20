# FIX-UI-R7-B1: Cloudinary Delivery Audit

Date: 2026-12-20

## Goal

Verify whether the backend constructs Cloudinary delivery URLs for candidate
photos, blur placeholders, or group logos, confirm delivery URL construction
lives on the frontend if only public IDs are returned, correct the documented
URL contract if needed, and confirm no leftover load-test rate-limit override
remains in local config.

## Findings

- The active backend (`src/worker.ts` / `src/server.ts`, `pnpm dev`) builds no
  `res.cloudinary.com` delivery URLs. A search of `src/` for
  `res.cloudinary.com`, `photoUrl`, `logoUrl`, `placeholderUrl`,
  `ballot_card_thumb`, and `ballot_card_placeholder` found no delivery URL
  construction.
- Cloudinary is used only for API-side operations against `api.cloudinary.com`:
  signed staging upload parameters (`signUpload`), rename/promotion (`rename`),
  staging/prefix purge, and folder deletion in
  `src/services/cloudinary.service.ts`.
- Backend responses return public IDs only:
  - `POST /api/v1/host/stations/:stationId/uploads/sign` returns `publicId`,
    `cloudName`, `apiKey`, the signature, and upload parameters. It returns no
    delivery URL (`url`, `secure_url`, `secureUrl`) and no
    `res.cloudinary.com` string.
  - Candidate records store/return `cloudinaryPublicId`; public voting returns
    that value as `publicId`.
  - Station logo promotion stores/returns `logoPublicId` on the station record.
- URL construction therefore lives purely on the frontend
  (`frontend/src/lib/cloudinary-image.ts`).
- `docs/api.md` documented the frontend URL template with a bare
  `<named-transformation>` segment. Under Cloudinary Strict Transformations
  named transformations use the `t_<name>` URL form; bare names, empty
  segments, and untransformed original URLs are not permitted. That doc has
  been corrected to require `t_<name>` and to state the no-bare-name,
  no-double-slash, no-raw-original rules, including for group logos.
- Note: `frontend/src/lib/cloudinary-image.ts` currently emits bare
  transformation names (`ballot_card_thumb` / `ballot_card_placeholder`). It is
  frontend runtime code and was left untouched as instructed; it needs a
  separate frontend fix to emit `t_ballot_card_thumb` /
  `t_ballot_card_placeholder`. The live 401s for both bare and `t_` variants
  also indicate the named transformations are not yet created/allowlisted in
  the Cloudinary account, which is account configuration, not backend code.
- Legacy prototype only: `index.js` (`pnpm dev:legacy`) wires
  `src/routes/admin.js` -> `src/middleware/upload.js`, which uses
  `multer-storage-cloudinary` and stores `req.file.path`. It is not used by the
  deployed worker or `src/server.ts`, and its `photo_url` /
  `cloudinary_image_url` columns were replaced by `cloudinary_public_id` in
  migration `0013_cloudinary_public_ids.sql`. It was left untouched.
- Config check: `.env.local` has no `RATE_LIMIT_IP_MULTIPLIER` entry (names
  only inspected; no secret values recorded). `src/config/env.ts` defines
  `RATE_LIMIT_IP_MULTIPLIER` with a default of `1` and rejects values above `1`
  when `APP_ENV=production`; no hard-coded test override remains.

## URL pattern contract

Backend returns public IDs only; frontend emits named-transformation delivery
URLs with the `t_` prefix and no empty/double slashes:

- `https://res.cloudinary.com/<cloudName>/image/upload/t_<name>/v<version>/<publicId>`
  (version segment optional)
- `https://res.cloudinary.com/<cloudName>/image/upload/t_<name>/<publicId>`
- Allowlisted named transformations: `t_ballot_card_thumb`,
  `t_ballot_card_placeholder`. Group logo public IDs use the same form.
- Never emit `.../image/upload/<name>/...`, `.../image/upload//...`, or
  `.../image/upload/<publicId>` without a named transformation.

## Files created

- `docs/implementation-log/FIX-UI-R7-B1-cloudinary-delivery-audit.md`

## Files changed

- `docs/api.md`
- `src/services/cloudinary.service.test.ts`

## Decisions and deviations

- Runtime code was left untouched because the backend returns only public IDs.
- Only documentation and a regression assertion on the upload-sign contract
  were changed.
- Legacy Express prototype files were not modified.

## Commands run

- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`

## Test results

- `pnpm typecheck`: passed
- `pnpm lint`: passed
- `pnpm test`: 30 test files passed, 166 tests passed

## Manual steps

- Create/allowlist named transformations `ballot_card_thumb` and
  `ballot_card_placeholder` in the Cloudinary console under Strict
  Transformations.
- Update the frontend delivery helper to emit `t_ballot_card_thumb` and
  `t_ballot_card_placeholder` (and `t_<name>` for logo delivery).
- Copy the updated `docs/api.md` Cloudinary URL section to
  `frontend/docs/api-reference.md`.
