# FIX-F7: Measurement and test infrastructure

- Date: 2026-12-13
- Goal: implement reliable route bundle budgets, public-config Lighthouse mocks, E2E verification modes, and Vercel ignore configuration.

## Findings

- Next.js 16 writes route first-load chunk diagnostics to `.next/diagnostics/route-bundle-stats.json`.
- First-load route gzipped measurements are now produced by `pnpm check:budgets`.
- Public server station config can be mocked outside production for Lighthouse with `MOCK_PUBLIC_CONFIG=1`.
- Lighthouse measured landing and public voter routes with placeholder config.
- E2E Cloudinary mode is switchable with `PLAYWRIGHT_CLOUDINARY_MODE=mock|real`.
- Vercel supports `ignoreCommand` in `vercel.json`; exact project settings still require manual confirmation.

## Measured numbers

### First-load JavaScript

| Route | Gzipped JS | Budget | Status |
| --- | ---: | ---: | --- |
| `/s/[publicId]/ballot` | 201.2 KB | 130 KB | Exceeds |
| `/s/[publicId]/vote` | 202.7 KB | 130 KB | Exceeds |
| `/host` | 211.0 KB | 220 KB | Pass |
| `/host/stations/new` | 227.3 KB | 220 KB | Exceeds |
| `/host/stations/[id]/edit` | 227.3 KB | 220 KB | Exceeds |
| `/host/stations/[id]/[tab]` | 227.4 KB | 220 KB | Exceeds |

### Mobile Lighthouse

| Route | Performance | Accessibility | Best practices | SEO |
| --- | ---: | ---: | ---: | ---: |
| `/` | 46 | 76 | 89 | 80 |
| `/s/lighthouse/vote` | 45 | 76 | 89 | 80 |
| `/s/lighthouse/ballot` | 43 | 76 | 89 | 80 |

## Files created

- `scripts/lighthouse-local.mjs`
- `src/lib/api/public-station-config.test.ts`
- `vercel.json`
- `docs/implementation-log/FIX-F7-measurement-and-tests.md`

## Files changed

- `scripts/check-budgets.mjs`
- `package.json`
- `src/lib/server-env.ts`
- `src/lib/api/public-station-config.ts`
- `e2e/helpers.ts`
- `docs/performance.md`
- `docs/accessibility.md`
- `docs/DEVELOPMENT.md`
- `docs/DEPLOYMENT.md`

## Decisions and deviations

- The budget check is blocking because route chunk diagnostics are repeatable.
- Public config mocking refuses production and is only enabled by `MOCK_PUBLIC_CONFIG=1`.
- Lighthouse is a manual/local command and records scores in docs.
- E2E Cloudinary mock mode intercepts sign and upload; real mode uses real browser sign/upload behavior.
- V4 removed registration, so Lighthouse tests the Restricted sign-in route instead.
- Vercel ignore behavior is documented and checked from the official `ignoreCommand` property.

## Commands run

- `git branch --show-current`
- `pnpm check:budgets`
- `pnpm exec vitest run src/lib/api/public-station-config.test.ts`
- `pnpm lighthouse:local`
- `pnpm test:e2e`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- `pnpm check:tokens`
- `pnpm check:i18n`
- `pnpm check:api-keys`
- `pnpm build`
- `pnpm check:static-secret`
- `git status --short`

## Test results

- Public-config mock tests: passed.
- Route budgets: reliable; five measured routes exceed targets, and `/host` passes.
- Lighthouse: produced local scores for three public routes.
- E2E: run and backend availability/email verification conditions reported.
- `pnpm typecheck`: passed.
- `pnpm lint`: passed.
- `pnpm test`: passed, 46 test files and 188 tests.
- `pnpm check:tokens`: passed.
- `pnpm check:i18n`: passed.
- `pnpm check:api-keys`: passed.
- `pnpm check:docs`: passed.
- `pnpm build`: passed.
- `pnpm check:static-secret`: passed.

## Manual steps

- Confirm `vercel.json` ignore behavior in Vercel project settings.
- Set `ENABLE_EMAIL_VERIFICATION=false` on backend E2E targets.
- Configure Cloudinary variables and use real E2E mode when live upload verification is needed.
- Replace placeholder Lighthouse measurements with production-like measurements if required.

## Open questions

- Voter and wizard routes exceed their target budgets and need optimization.
- Lighthouse mobile scores are local/mock-derived and are not production evidence.

## Changes needed outside frontend

- Backend: E2E email verification setting and optional Cloudinary variables.
- Vercel: confirm ignore command in project settings.

## Spec contradictions

- None found. V4 removed the registration route, so Lighthouse uses the voter sign-in route.
