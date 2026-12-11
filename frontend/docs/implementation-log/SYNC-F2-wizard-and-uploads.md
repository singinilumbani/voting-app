# SYNC-F2 Wizard and Uploads

Date: 2026-12-11

## Goal

Implement D8 and the first half of D10:

- Step 1 group details and categories, including optional host branding.
- Step 2 candidate creation and signed image uploads.
- Browser image compression and 2 MB staging limits.
- Candidate and logo promotion payloads using `stagingPublicId`.
- Named Cloudinary image delivery from public IDs.
- Updated draft persistence and resume behavior.
- Updated MSW and E2E Cloudinary mocks.

## Files created

- `docs/implementation-log/SYNC-F2-wizard-and-uploads.md`
- `src/lib/cloudinary-image.test.ts`
- `src/lib/host/image-processing.test.ts`

## Files changed

- `docs/screens.md`
- `e2e/helpers.ts`
- `src/app/s/[publicId]/vote/page.tsx`
- `src/components/host/CandidateEditorDialog.tsx`
- `src/components/host/ImageUploader.tsx`
- `src/components/host/ImageUploader.test.tsx`
- `src/components/host/StationDetail.tsx`
- `src/components/host/StationDetail.test.tsx`
- `src/components/host/StationWizard.tsx`
- `src/components/host/StationWizard.test.tsx`
- `src/components/voter/BallotExperience.tsx`
- `src/lib/api/schemas.ts`
- `src/lib/api/stations.ts`
- `src/lib/cloudinary-image.ts`
- `src/lib/host/image-processing.ts`
- `src/lib/host/station-draft.ts`
- `src/lib/host/station-draft.test.ts`
- `src/locales/en.json`
- `src/mocks/handlers.ts`

## Files deleted

- None.

## Decisions and deviations

- The wizard retains the existing split draft pages for group basics/categories/candidates, but all implemented steps use public IDs only.
- Candidate and logo uploads use the refreshed `kind`, `candidateUuid`, `draftSessionId`, `publicId`, `assetFolder`, `uploadPreset`, and `maxBytes` sign contract.
- Originals above 15 MB are rejected; accepted images are resized to at most 800 px and compressed as JPEG/WebP to fit `maxBytes`.
- Cloudinary responses are parsed as `public_id`; full image URLs are not stored or persisted.
- Candidate promotion sends `stagingPublicId` through create/update candidate requests.
- Host logo promotion sends `stagingPublicId` through `PUT /logo`.
- Candidate lists use named transformations `ballot_card_thumb` and CSS named-placeholder backgrounds use `ballot_card_placeholder`.
- Roster and dispatch remain temporary stubs and are reserved for later sync prompts.

## Commands run

- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- `pnpm check:tokens`
- `pnpm check:i18n`
- `pnpm build`

The i18n command was also run correctly with `pnpm check:i18n` after the initial transcription typo was corrected.

## Test results

- TypeScript: passed.
- ESLint: passed.
- Vitest: 32 test files passed, 132 tests passed.
- Design-token check: passed.
- i18n key check: passed, 513 keys checked.
- Production build: passed.

## Manual steps

- Configure `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` in the frontend environment.
- Create `candidate_photo_signed` and `host_branding_signed` presets in Cloudinary.
- Create named transformations `ballot_card_thumb` and `ballot_card_placeholder`.
- Enable Dynamic Folder Mode and Strict Transformations.
- Verify staging and promotion prefixes against the backend environment.
- Add a real 15 MB boundary fixture and canvas-backed browser test when browser E2E infrastructure is available.

## Open questions

- No implementation-blocking ambiguity remains in D8/D10.
- The retained wizard step labels and numbering are still a local presentation detail; Step 1 can present group details and categories as implemented.

## Ambiguities from `docs/spec-sync/v4-delta.md`

- D8 does not define browser canvas fallback behavior; the implementation uses Web Canvas, WebP first, JPEG fallback and a 15 MB original limit.
- The later restricted roster and dispatch steps remain intentionally unimplemented and are documented as stubs.

## Changes needed outside frontend

- Cloudinary owner-console preset and named-transformation setup.
- Backend Cloudinary environment and promotion/purge configuration.
