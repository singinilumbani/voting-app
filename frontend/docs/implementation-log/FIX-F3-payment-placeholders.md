# FIX-F3: Gateway-neutral payment placeholders

- Date: 2026-12-13
- Goal: isolate payment-required logic, remove legacy gateway naming, keep provider badges text-only, keep analytics CSV-only, and prove the disabled billing state makes no payment request.

## Findings

- `docs/verification/payments-legacy-inventory.md` was read.
- `docs/api-reference.md` defines host `plan` as a string and has no dedicated payment-required field.
- The current frontend used `host.plan === "PAYMENT_REQUIRED"` directly in the dashboard and payment-error checks in the station wizard.
- The current billing status request is disabled by `NEXT_PUBLIC_ENABLE_PAYMENTS=false`.
- Analytics export already offered CSV only.
- The current active UI and translation keys did not contain the old gateway name.

## Files created

- `src/lib/billing/payment-required.ts`
- `src/lib/billing/payment-required.test.ts`
- `docs/implementation-log/FIX-F3-payment-placeholders.md`

## Files changed

- `src/components/host/StationDashboard.tsx`
- `src/components/host/StationWizard.tsx`
- `src/components/host/BillingPage.test.tsx`
- `src/components/host/StationAnalytics.test.tsx`
- `docs/screens.md`
- `docs/project-specification.md`
- `docs/spec-sync/Project_Specification__Malawian_Digital_Vote_Hosting___Analytics_Platform.md`
- `docs/spec-sync/v4-delta.md`
- `docs/spec-sync/frontend-plan.md`
- `docs/spec-sync/frontend-traceability.md`
- `docs/verification/payments-legacy-inventory.md`
- `docs/implementation-log/F12-remaining-screens.md`
- `docs/Frontend_ambiguities.md`

## Decisions and deviations

- Added `src/lib/billing/payment-required.ts` as the single module for host-plan and API-error payment-required checks.
- The module documents that `docs/api-reference.md` exposes only `plan` and no dedicated field. It preserves the current `PAYMENT_REQUIRED` assumption and isolates it for the OneKhusa prompt.
- The station wizard now delegates 402/payment-required detection to the shared module.
- The disabled billing test spies on `billingApi.status` and fails if the request is attempted.
- Provider badges remain text-only; no React Icons dependency or provider logo files were added.
- Analytics export remains CSV-only; a test asserts there is no PDF option.
- The old gateway name was removed from frontend docs by replacing it with OneKhusa and neutralizing gateway-specific endpoint claims. The OneKhusa integration remains unverified and disabled.
- No old gateway-specific i18n key existed, so no translation key was renamed.
- Historical implementation logs were updated only to remove the old gateway name; their historical workflow remains otherwise unchanged.

## Renamed i18n keys

- None. The active translation keys were already gateway-neutral.

## Commands run

- `git branch --show-current`
- `pnpm exec vitest run src/lib/billing/payment-required.test.ts src/components/host/BillingPage.test.tsx src/components/host/StationDashboard.test.tsx src/components/host/StationAnalytics.test.tsx`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- `pnpm check:tokens`
- `pnpm check:i18n`
- `pnpm check:docs`
- `pnpm build`
- `git status --short`

## Test results

- Focused payment/analytics tests: passed, 28 tests.
- `pnpm typecheck`: passed.
- `pnpm lint`: passed.
- `pnpm test`: passed, 43 test files and 176 tests.
- `pnpm check:tokens`: passed.
- `pnpm check:i18n`: passed, 600 keys checked.
- `pnpm check:docs`: passed.
- `pnpm build`: passed. Next.js emitted the existing `middleware` convention deprecation warning.

## Manual steps

- Supply the OneKhusa research pack and approved backend contract before enabling payment requests.
- Configure `NEXT_PUBLIC_ENABLE_PAYMENTS=true` only in a controlled environment after the approved contract exists.
- Supply provider logo files later under `public/providers/` if the OneKhusa integration pack adds React Icons/logo handling.

## Open questions

- The backend contract does not yet define a dedicated payment-required host field.
- OneKhusa endpoint, provider, checkout, verification, webhook and receipt details remain unverified.

## Changes needed outside frontend

- Backend: approved OneKhusa contract and payment-required field/key.
- Backend: approved provider/product/pricing data.
- Integration pack: approved OneKhusa wording and provider claims.
