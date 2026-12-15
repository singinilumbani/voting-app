# FIX-F4: Host station management contract alignment

- Date: 2026-12-13
- Goal: align host draft discard, start-voting warnings, activity logs, share links, removed-feature cleanup, and upload limits with the refreshed backend contract.

## Findings

- `docs/api-reference.md` was refreshed from `backend/docs/api.md`.
- The backend API copy was updated to document the activity-log endpoint response fields:
  `id`, `pollingStationId`, `actorUserId`, `eventType`, and `createdAt`.
- The refreshed API copy documents DRAFT-only `DELETE /api/v1/host/stations/:stationId`.
- The start-voting warning response documents both `pendingCount` and `unsentCount`; the frontend now uses `unsentCount`.
- `NEXT_PUBLIC_APP_URL` was not in the public environment schema, and share links used `window.location.origin`.
- The upload flow compressed the original file with a 2 MB constant before asking the sign endpoint; it now asks for the sign response first and uses `maxBytes`.

## Files created

- `src/lib/host/public-station-url.ts`
- `src/lib/host/public-station-url.test.ts`
- `docs/implementation-log/FIX-F4-station-management.md`

## Files changed

- `src/lib/api/schemas.ts`
- `src/lib/api/stations.ts`
- `src/lib/env.ts`
- `src/components/host/StationWizard.tsx`
- `src/components/host/StationWizard.test.tsx`
- `src/components/host/StationDetail.tsx`
- `src/components/host/StationDetail.test.tsx`
- `src/components/host/ImageUploader.tsx`
- `src/components/host/ImageUploader.test.tsx`
- `src/lib/host/image-processing.ts`
- `src/lib/host/image-processing.test.ts`
- `src/lib/host/station-detail-tabs.test.ts`
- `src/mocks/handlers.ts`
- `src/locales/en.json`
- `src/styles/globals.css`
- `docs/api-reference.md`
- `docs/screens.md`
- `docs/spec-sync/frontend-handoff.md`
- `docs/spec-sync/frontend-plan.md`

## Files deleted

- None.

## Backend file refreshed

- `backend/docs/api.md`
  - Added `GET /api/v1/host/stations/:stationId/activity-log` to the host station endpoint table.
  - Documented the activity response shape and exact fields.
  - The frontend canonical copy was refreshed from this backend file.

## Decisions and deviations

- Server draft discard now calls `DELETE /api/v1/host/stations/:stationId` when a saved draft has a server station id, then clears browser draft progress and staging public IDs.
- Server delete errors use the API message key. Local storage removal errors use `station.draft.storageUnavailable`.
- The start-voting dialog uses `unsentCount` from the warning response and sends `{ confirm: true }`.
- Activity schema fields now match the backend response. Unknown event types remain accepted for forward compatibility; development renders the raw type, production renders a generic label.
- Share links now use `NEXT_PUBLIC_APP_URL`, not the browser origin.
- Upload compression asks for the sign response first and uses `signature.maxBytes`; 2 MB remains the fallback only when the response omits `maxBytes`.
- Removed obsolete approval-queue/mobile-gate CSS and removed removed-tab names from the station-tab test.
- Removed undocumented `VOTING_STARTED` and `STATION_CANCELLED` activity labels; the backend activity enum documents only candidate-added and candidate-edited events.
- Removed legacy status names from active frontend handoff/plan docs. Historical implementation logs retain old names as historical evidence.
- Removed route smoke tests were intentionally retained because they prove removed routes return 404.

## Removed leftovers

- Approval queue CSS selectors and mobile-required CSS selector.
- `voters` and `approval-queue` names from the station-detail tab test.
- `VOTING_STARTED` and `STATION_CANCELLED` activity labels.
- Legacy registration/voting status names from active frontend handoff/plan docs.
- The 2 MB constant as the initial upload-compression limit.

## Commands run

- `git branch --show-current`
- `pnpm exec vitest run src/components/host/StationWizard.test.tsx src/components/host/StationDetail.test.tsx src/lib/host/public-station-url.test.ts src/components/host/ImageUploader.test.tsx src/lib/host/image-processing.test.ts src/lib/host/station-detail-tabs.test.ts`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- `pnpm check:tokens`
- `pnpm check:i18n`
- `pnpm check:docs`
- `pnpm build`
- `git status --short`

## Test results

- Targeted host contract tests: passed, 30 tests.
- `pnpm typecheck`: passed.
- `pnpm lint`: passed.
- `pnpm test`: passed, 44 test files and 177 tests.
- `pnpm check:tokens`: passed.
- `pnpm check:i18n`: passed, 603 keys checked.
- `pnpm check:docs`: passed, 21 Markdown files checked.
- `pnpm build`: passed. Next.js emitted the existing `middleware` convention deprecation warning.

## Manual steps

- Set `NEXT_PUBLIC_APP_URL` to the public frontend origin in deployment environments.
- Verify the server DRAFT delete endpoint against a live backend and confirm Cloudinary prefix purge behavior.
- Verify the activity endpoint and unknown-event fallback against live backend responses.
- Verify the sign endpoint returns `maxBytes` and test a real 15 MB boundary image.

## Open questions

- None blocking frontend implementation.
- The backend activity schema is now documented, but live response serialization should still be smoke-tested.

## Changes needed outside frontend

- `backend/docs/api.md` was updated to document the activity-log response.
- No backend source code was changed.

## Spec contradictions

- None found. The frontend now follows the refreshed API contract for draft deletion, activity fields, start-voting warning counts, and share-link construction.
