# SYNC-F5: Analytics, E2E and cleanup

- Date: 2026-12-12
- Goal: implement D11 analytics, refresh E2E journeys, remove stale v3 docs, and verify ExcelJS bundle isolation.
- Branch verified: `fix/ambiguity-fixes`

## Files created

- `scripts/check-roster-bundle.mjs`
- `src/lib/host/station-detail-tabs.ts`
- `src/lib/host/station-detail-tabs.test.ts`
- `docs/implementation-log/SYNC-F5-analytics-e2e-cleanup.md`

## Files changed

- `src/components/host/StationDashboard.tsx`
- `src/components/host/StationDashboard.test.tsx`
- `src/components/host/StationAnalytics.tsx`
- `src/components/host/StationAnalytics.test.tsx`
- `src/components/host/StationDetail.tsx`
- `src/components/host/StationDetail.test.tsx`
- `src/components/host/StationWizard.test.tsx`
- `src/app/host/stations/[id]/[tab]/page.tsx`
- `src/lib/api/schemas.ts`
- `src/lib/host/station-validation.ts`
- `src/lib/shared/schemas.ts`
- `src/lib/shared/station-constants.ts`
- `src/middleware.ts`
- `src/mocks/handlers.ts`
- `src/locales/en.json`
- `e2e/helpers.ts`
- `e2e/journeys.spec.ts`
- `e2e/route-smoke.spec.ts`
- `package.json`
- `scripts/check-budgets.mjs`
- `docs/DEVELOPMENT.md`
- `docs/Frontend_ambiguities.md`
- `docs/README.md`
- `docs/performance.md`
- `docs/reference/api.md`
- `docs/screens-audit.md`
- `docs/screens.md`
- `docs/implementation-log/README.md`

## Files deleted

- None. The v3 API and screen audit documents were replaced with pointers to the refreshed v4 documentation.

## Decisions and deviations

- Dashboard status filters use `DRAFT`, `OPEN`, `CLOSED`, `ARCHIVED`, and `CANCELLED`. The station list request still uses its documented `All` filter; status selection is applied locally.
- Restricted dashboard cards show roster size, invitations sent, and ballots. Open cards show ballots only. Restricted analytics turnout is ballots divided by roster size and includes invitation counts and a roster link.
- The analytics audit remains station-wide and contains no candidate or ballot-choice data.
- Invalid station-detail tabs are rejected before host authentication redirects and before page streaming so the removed voter/approval routes return HTTP 404. The tab IDs and route guard share a server-safe helper.
- Scheduling date bounds use the current-time hook and keep the field disabled until that time is available, avoiding impure `Date.now()` calls during render.
- Replaced the stale v3 `docs/reference/api.md` body with a link to the current `docs/api-reference.md`; the screens audit now points to the current screens inventory.
- ExcelJS was already present from the previous roster implementation; this increment added no dependencies. `check:roster-bundle` inspects every route's first-load chunks and confirms the ExcelJS chunk is lazy.
- Current first-load JavaScript for both roster wizard routes is 771,804 bytes uncompressed (754 KiB), or 231,328 bytes gzipped. ExcelJS is isolated from first-load JavaScript across all 28 built routes.
- The restricted-voter browser journey remains explicitly skipped until BT2 provides its development-only test email outbox. The Open journey also skips when the backend health endpoint is unavailable.
- No files outside the frontend workspace were changed.

## Commands run and results

- Focused dashboard, analytics, detail, wizard, and voter tests — passed, 35 tests.
- `pnpm typecheck` — passed.
- `pnpm lint` — passed.
- `pnpm test` — passed, 42 files and 168 tests.
- `pnpm check:tokens` — passed.
- `pnpm check:i18n` — passed, 600 keys checked.
- `pnpm build` — passed. Next.js reports the existing `middleware` convention deprecation warning.
- `pnpm check:roster-bundle` — passed; ExcelJS absent from first-load JavaScript on all 28 routes.
- `pnpm check:budgets` — completed; build-manifest estimate reported 168 KB gzipped for each checked route.
- `pnpm exec playwright test e2e/route-smoke.spec.ts` — passed, 4 tests; removed routes return HTTP 404.
- `pnpm test:e2e` — passed, 4 tests and 4 skipped. Restricted-flow skip requires BT2's outbox; API journeys were skipped because the backend health endpoint was unavailable.

## Manual steps for me

- Start the backend and verify the refreshed analytics response includes `rosterSize` and `invitationCounts` for Restricted stations.
- Provide BT2's development-only test email outbox, then rerun the Restricted roster-to-ballot E2E journey against the integration environment.
- Configure and verify Cloudinary and the named image transformations in the deployment environment.
- Investigate the existing root `SessionExpiredDialog` QueryClient browser error before relying on broader browser-console checks.

## Open questions

- No D11 behavior is ambiguous in the supplied delta. Live backend parity could not be verified because the backend was unavailable.
- PDF analytics export remains deferred and was not changed by D11.
- Next.js still warns that `src/middleware.ts` is deprecated; migrating it to `src/proxy.ts` was not part of this sync.
- Playwright's dev server logged an existing `SessionExpiredDialog` missing-QueryClient browser error and fell back from the remote Commissioner font because the font endpoint was unreachable; route-smoke assertions passed despite these logs.

## Changes needed outside frontend

- No code changes are required outside the frontend. The backend integration pack must provide the documented analytics contract and BT2 test email outbox before full live E2E coverage is possible.
