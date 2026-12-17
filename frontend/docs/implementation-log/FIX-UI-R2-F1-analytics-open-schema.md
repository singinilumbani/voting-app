# FIX-UI-R2-F1: Analytics Open Snapshot Schema

Date: 2026-12-17

## Goal and root cause

Align the Live Analytics response schema and consumers with the documented
`GET /api/v1/host/stations/:stationId/analytics/snapshot` contract. Open
(`PUBLIC_POLL`) responses returned `null` for `rosterSize`, `turnoutPercent`,
and `invitationCounts`, while the frontend schema rejected the first and third
fields. The analytics candidate schema also expected `imageUrl` instead of the
documented nullable `publicId`. Those mismatches caused a successful API
response to become a query error and show the translated fallback.

## Findings and behavior

- The schema now accepts nullable Open metrics, an optional nullable
  `turnoutPercent`, nullable countdown seconds, and the documented category
  candidate shape. Restricted snapshots still require a non-null roster size
  and invitation counts.
- Open analytics shows ballots cast, countdown, category results, the
  station-wide audit drawer, CSV export, possible-duplicate count, and the
  translated notice "Open poll: results are not verified". It does not show
  roster turnout or invitation progress.
- Restricted analytics retains the turnout gauge and invitation counts.
  Empty rosters render as `0.0%` and `0 / 0`, without divide-by-zero output.
- MSW analytics responses now include the nullable Open fields, Restricted
  turnout, and documented category fields.
- API response schema mismatches log only Zod issue codes and field paths in
  development; response bodies are not logged. The UI continues to show its
  translated error fallback.
- API error responses continue to display their translated message key.
- `StationDashboard.test.tsx` was not changed and passed.

## Files changed

- `src/lib/api/schemas.ts`
- `src/lib/api/schemas.test.ts`
- `src/lib/api/client.ts`
- `src/lib/api/client.test.ts`
- `src/components/host/StationAnalytics.tsx`
- `src/components/host/StationAnalytics.test.tsx`
- `src/components/host/StationDashboard.tsx`
- `src/mocks/handlers.ts`
- `src/locales/en.json`
- `docs/implementation-log/FIX-UI-R2-F1-analytics-open-schema.md`

## Commands and results

- `pnpm exec vitest run src/lib/api/schemas.test.ts src/lib/api/client.test.ts src/components/host/StationAnalytics.test.tsx src/components/host/StationDashboard.test.tsx` — passed, 4 files / 34 tests.
- `pnpm typecheck` — passed.
- `pnpm lint` — passed.
- `pnpm test` — passed, 51 files / 213 tests.
- `pnpm check:tokens` — passed.
- `pnpm check:i18n` — passed, 605 keys checked.
- `pnpm check:api-keys` — passed, 98 catalog keys checked.
- `pnpm build` — passed on Next.js 16.4.5.

## Manual steps and open questions

- Smoke-test one Open and one Restricted station against the deployed API to
  confirm the live payload still matches `docs/api-reference.md`.
- No unresolved implementation questions.
