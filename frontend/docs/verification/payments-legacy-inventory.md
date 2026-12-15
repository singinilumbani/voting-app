# Legacy payments inventory for OneKhusa

- Date: 2026-12-13
- Scope: read-only frontend verification. No application code was changed.
- Workspace: frontend application only.
- Branch checked: `fix/ambiguity-fixes`.

## What was checked

- Read `docs/implementation-log/F12-remaining-screens.md`.
- Searched current frontend files case-insensitively for `onekhusa`, `onekhusa`, `billing`, `payment`, `checkout`, `receipt`, `plan`, `PAYMENT_REQUIRED`, `NEXT_PUBLIC_ENABLE_PAYMENTS`, and provider badges.
- Read the current billing route/components, API client, environment schema, host plan schema, station payment gate integration, navigation, mocks, tests, i18n, deployment examples, and payment-related documentation.
- Checked `docs/api-reference.md` and `docs/reference/api.md` for payment endpoints.
- Ran read-only git history searches for billing/F12 commits and billing-related files.
- Captured `git status --short` before and after creating this report.

## Verdict

**F12 BILLING RUN.**

Evidence:

- Commit `7cc363d` (`feat(billing): implement billing screens, payment gate, and related tests`) created the billing route, loading state, `BillingPage`, `PaymentGateDialog`, station-wizard gate integration, navigation links, translations, styles, tests and route smoke coverage.
- Commit `ca174a1` (`feat: implement remaining screens and enhance billing status handling with metadata and loading/error states`) added the then-placeholder billing-status API client/MSW handler and enhanced the billing page.
- `docs/implementation-log/F12-remaining-screens.md` records the F12 goal, files changed, commands run, test results and manual steps. It states that the billing UI was ready for integration but did not invent API calls.
- The current frontend retains the F12 route, components, tests and environment gate. The placeholder billing-status client and MSW handler were removed by FIX-F3.

This verdict means the F12 **frontend billing shell/work was run**. It does **not** mean a real OneKhusa or other payment integration was run. F12 deliberately stopped at a disabled/deferred UI and a status-only mock/API call.

## Payment-related inventory

Recommendation meanings:

- **Delete**: remove or replace because it is a fake/local-only payment behavior or obsolete gateway-specific assumption.
- **Adapt for OneKhusa**: retain the surrounding UI/route but replace the contract, wording, provider list or integration behavior after the OneKhusa research/contract pack.
- **Keep**: retain as generic shell, feature gate or historical evidence; update only if the new contract requires it.

| Area | File and evidence | Current behavior / mention | Recommendation |
|---|---|---|---|
| Route | `src/app/host/billing/page.tsx:1-11` | `/host/billing` renders `BillingPage` and sets the Billing metadata title. | **Keep** as the route shell; adapt content for OneKhusa. |
| Route loading | `src/app/host/billing/loading.tsx:1-11` | Billing-specific skeleton/loading translation. | **Keep**; adapt the loading key only if naming changes. |
| Component | `src/components/host/BillingPage.tsx:20-174` | Billing page, feature gate, current plan, Pay-per-use/Premium controls, status state, local fake payment transitions and local receipt download. | **Adapt for OneKhusa**. Delete local `startPayment`/fake status transitions and replace with approved checkout/status/receipt calls. |
| Component | `src/components/host/PaymentGateDialog.tsx:1-50` | Generic payment-required dialog; routes to `/host/billing`; offers Pay-per-use/monthly/annual choices. | **Adapt for OneKhusa**. Keep the gate pattern, replace product/pricing/provider wording and approved navigation behavior. |
| Component | `src/components/host/StationWizard.tsx:640-671`, `1391-1394` | Launch catches `errors.payment.required` or HTTP 402 and opens `PaymentGateDialog`. | **Keep** the gate trigger unless the backend contract changes; adapt the error key/response shape for OneKhusa. |
| Component | `src/components/host/StationDashboard.tsx:103-105` | Displays a payment-required banner when `host.plan.toUpperCase() === "PAYMENT_REQUIRED"`. | **Adapt for OneKhusa** or **delete** if the backend exposes a dedicated payment-required field/key. This is an explicit assumption documented in F5/F12. |
| Component/navigation | `src/components/host/HostPages.tsx:39-54` | `HostShell` passes `/host/billing` and `navigation.billing` into `AppShell`. | **Keep** the link; adapt label/product wording only. |
| Layout component | `src/components/layout/AppShell.tsx:10-79` | Generic billing href/label props passed to desktop and mobile navigation. | **Keep**; no gateway-specific behavior. |
| Layout component | `src/components/layout/DesktopNavBar.tsx:8-40` | Optional Billing link. | **Keep**. |
| Layout component | `src/components/layout/NavMenuModal.tsx:8-62` | Optional mobile Billing link. | **Keep**. |
| Hook | None | No payment-specific hook exists. `BillingPage` contains only local placeholder state. | **Keep** no hook until an approved OneKhusa contract exists. |
| API client | Deleted `src/lib/api/billing.ts` | The placeholder status client was removed by FIX-F3. | **Delete**; add a new client only with an approved OneKhusa contract. |
| API schema | `src/lib/api/schemas.ts:3-12`, `299` | Host DTO contains a generic `plan: string`; `HostDto` is inferred from it. | **Adapt**: replace `PAYMENT_REQUIRED` assumptions or define an explicit payment-state field in the approved contract. |
| Station API call | `src/lib/api/stations.ts:183-190` | `POST /api/v1/host/stations/:stationId/launch` can return 402/payment-required, triggering the gate. | **Keep** as station lifecycle behavior; verify the OneKhusa backend contract does not change the 402/key. |
| Mock handler | `src/mocks/handlers.ts` | The placeholder `GET /api/v1/host/billing/status` handler was removed. | **Keep deleted** until an approved OneKhusa contract exists. |
| Mock host/export | `src/mocks/handlers.ts:8-16`, `165-175` | Mock host has `plan: "FREE"`; account export includes `payments: []`. | **Adapt** plan/payment fields to the approved contract. Keep `payments: []` only if export still includes payment records. |
| Test | `src/components/host/BillingPage.test.tsx:46-98` | Tests accessibility, disabled state, no network request, status labels, monthly/annual toggle and failed retry UI. | **Adapt for OneKhusa**. Add real checkout/status/receipt contract tests; delete tests of fake local transitions. |
| Test | `src/components/host/PaymentGateDialog.test.tsx:12-30` | Tests accessibility, choices and navigation to `/host/billing`. | **Keep** the navigation/accessibility assertions; adapt product wording. |
| Test | `src/components/host/StationDashboard.test.tsx:146-168` | Tests `PAYMENT_REQUIRED` banner. | **Adapt or delete** with the host plan-field contract. |
| Test | `src/components/route-smoke.test.tsx:12-33` | Route smoke inventory includes `/host/billing`. | **Keep**. |
| Environment gate | `src/lib/env.ts:3-10`, `20-27`, `39-46` | `NEXT_PUBLIC_ENABLE_PAYMENTS` is validated and defaults to disabled; `getPublicEnv`/`getServerEnv` both read it. | **Keep** as a deployment kill switch; adapt its use only if OneKhusa should have a different rollout gate. |
| Environment example | `.env:7`, `.env.local:7` | `NEXT_PUBLIC_ENABLE_PAYMENTS` is present and disabled in the local examples. | **Keep**; do not print the actual environment value in reports or logs. |
| CI example | `ci/github-workflows/frontend-ci.yml:57-61` | CI sets the payment flag to disabled. | **Keep** until OneKhusa integration is explicitly enabled in a controlled environment. |
| Deployment doc | `docs/DEPLOYMENT.md:24-28` | Documents `NEXT_PUBLIC_ENABLE_PAYMENTS` with a disabled default. | **Adapt**: explain the OneKhusa rollout and approved backend prerequisites. |

### i18n keys

The following keys are in `src/locales/en.json` and are payment-related:

- `navigation.billing`
- `station.paymentRequired`
- `billing.title`, `billing.loading`, `billing.betaDisabled`, `billing.backToDashboard`
- `billing.currentPlan`, `billing.currentPlanDescription`, `billing.plans`
- `billing.payPerUse`, `billing.payPerUseDescription`
- `billing.premium`, `billing.monthly`, `billing.annual`
- `billing.premiumMonthlyDescription`, `billing.premiumAnnualDescription`
- `billing.checkout`, `billing.managePremium`
- `billing.providers`, `billing.providerAirtel`, `billing.providerTnm`, `billing.providerCard`
- `billing.paymentState`, `billing.status.pending`, `billing.status.successful`, `billing.status.failed`
- `billing.retry`, `billing.downloadReceipt`, `billing.receiptText`
- `billing.paymentGateTitle`, `billing.paymentGateDescription`, `billing.paymentGateContinue`

Evidence: `src/locales/en.json:227`, `440-479`.

Recommendation:

- **Adapt for OneKhusa**: replace provider badges and any OneKhusa-specific wording after approved wording is supplied.
- **Delete**: fake/local-only `billing.status.*`, `billing.retry`, `billing.downloadReceipt`, `billing.receiptText`, `billing.checkout` and `billing.managePremium` only when replacing the fake UI with real contract-backed actions.
- **Keep**: generic shell keys (`title`, `loading`, `betaDisabled`, `backToDashboard`, `currentPlan`, `plans`, `paymentGateTitle`, `paymentGateContinue`) if the OneKhusa flow retains the same structure.

There is also a code-only key `errors.payment.required` checked by `StationWizard.tsx:662-665`, but no matching key exists in `src/locales/en.json`. This is a **missing translation key** and should be resolved by the OneKhusa/backend contract work.

### Payment-related documentation

| Document | Evidence | Recommendation |
|---|---|---|
| `docs/implementation-log/F12-remaining-screens.md` | Goal, F12 files, disabled gate, no invented API calls, test results and manual OneKhusa prerequisite: lines 1-79. | **Keep as historical F12 evidence**; add a OneKhusa follow-up note rather than rewriting history. |
| `docs/implementation-log/F5-dashboard-and-wizard.md` | Payment-required host field is an explicit assumption: lines 32-33, 77-79. | **Adapt**: replace the assumption with the approved OneKhusa backend field/key. |
| `docs/implementation-log/F13-accessibility-and-performance.md` | Billing/payment-dialog accessibility assertions: lines 17-18, 33-35. | **Keep**; update test wording only if the OneKhusa UI changes. |
| `docs/screens.md` | `/host/billing` inventory and provider badges: lines 27, 39-40. | **Adapt**: describe the OneKhusa flow and make it clear that no live integration exists. |
| `docs/DEPLOYMENT.md` | Payment feature flag: lines 24-28. | **Adapt** for OneKhusa rollout prerequisites. |
| `docs/accessibility.md` | Billing and payment-gate axe assertions: lines 7-9. | **Keep**; update if OneKhusa adds new interactions. |
| `docs/Frontend_ambiguities.md` | OneKhusa endpoint gap, payment-state/plan contract gap, provider-logo gap: lines 54-60. | **Adapt**: close or replace these rows with OneKhusa contract decisions. |
| `docs/project-specification.md` | Legacy OneKhusa gateway, checkout, webhook and provider claims: lines 45, 52, 477-485, 553-559. | **Adapt for OneKhusa**. This is the v3 specification copy; do not treat it as the current integration contract. |
| `docs/spec-sync/Project_Specification__Malawian_Digital_Vote_Hosting___Analytics_Platform.md` | Legacy OneKhusa gateway/spec copy: lines 42, 325-379. | **Keep as reference only**, or replace with the approved OneKhusa research pack. |
| `docs/spec-sync/v4-delta.md` | D12 says legacy gateway -> OneKhusa, integration separate and unverified: lines 27-29, 98-100. | **Keep** as authority; use it to gate the OneKhusa integration prompt. |
| `docs/spec-sync/frontend-plan.md` | D12 plan says rename wording, no integration, no successful mock: lines 193-204. | **Keep as historical plan**; replace with a OneKhusa integration prompt after research. |
| `docs/spec-sync/frontend-traceability.md` | Current traceability says active UI has no OneKhusa brand and the OneKhusa work is unverified: lines 45-46. | **Keep as verification evidence**; update when the OneKhusa work is implemented. |
| `docs/reference/api.md` | Removed by FIX-F1; it was a retired v3 copy that only mentioned `payments` in the export-data response. | **Deleted**; use `docs/api-reference.md` only. |
| `docs/api-reference.md` | Current API reference has no billing, checkout, status or receipt endpoint. | **Keep as current authority**; add approved OneKhusa endpoints and schemas only after backend sync. |

## API endpoint inventory

### Frontend calls or mocks

| Endpoint | Frontend call/mock | Exists in current API reference? | Result |
|---|---|---|---|
| `POST /api/v1/host/stations/:stationId/launch` | `stationsApi.launch()` in `src/lib/api/stations.ts:183-190`; station-wizard gate catches 402/payment-required at `StationWizard.tsx:662-670` | **Yes** in `docs/api-reference.md:52-53` | This is a station lifecycle endpoint, not a payment endpoint. It can trigger the payment gate. |

### Payment actions that do not call an API

- `BillingPage.startPayment()` (`BillingPage.tsx:45-49`) only sets local state and a timer. It does not call a checkout endpoint.
- The checkout, manage-Premium and retry buttons call `startPayment()` only (`BillingPage.tsx:99-103`, `128-132`, `143-147`).
- The receipt button creates a local text blob and downloads it (`BillingPage.tsx:152-168`). It does not call a receipt endpoint.
- `PaymentGateDialog` only navigates to `/host/billing` (`PaymentGateDialog.tsx:31-35`). It does not call a payment API.
- No frontend call or mock exists for `/payment`, `/checkout`, `/receipt`, `/verify-payment`, or a OneKhusa-specific endpoint.

### API-reference result

- `docs/api-reference.md` contains no billing, payment, checkout, receipt or OneKhusa endpoint.
- `docs/reference/api.md` was removed by FIX-F1; `docs/api-reference.md` is the canonical reference.
- The F12 log explicitly says the exact OneKhusa checkout/payment-status/receipt endpoints were absent (`F12-remaining-screens.md:75-77`).

## Can a payment request be made when the flag is disabled?

**No.** The frontend no longer has a payment-status client or handler, and the disabled page prevents all network activity:

1. `getPublicEnv()` validates `NEXT_PUBLIC_ENABLE_PAYMENTS` and defaults it to disabled (`src/lib/env.ts:3-10`, `20-27`).
2. `BillingPage` calculates `paymentsEnabled` only when the value is exactly `"true"` (`BillingPage.tsx:31-32`).
3. When disabled, `BillingPage` returns the beta-disabled screen before the enabled UI can render (`BillingPage.tsx:50-68`).
4. `startPayment()` is local-only and never invokes a payment API (`BillingPage.tsx:45-49`).
5. `PaymentGateDialog` only routes to `/host/billing` (`PaymentGateDialog.tsx:31-35`).
6. The disabled-state test spies on `globalThis.fetch` and asserts it is never called.

Therefore, with the flag disabled, no payment-related network request can be made through the current frontend. The station `launch` request is a station lifecycle request and is not a payment/checkout request.

## Old gateway names in UI copy, translations and comments

### Active source/UI

- No `OneKhusa` or `OneKhusa` name appears in `src/`.
- `src/locales/en.json` contains no old-gateway name.
- The active billing copy uses generic terms: `Pay-per-use`, `Premium`, `Payment providers`, Airtel Money, TNM Mpamba and Visa/Mastercard.

### Comments/logs and documentation

- `docs/implementation-log/F12-remaining-screens.md:34-35`, `68-69`, `75-77` names OneKhusa and says its endpoints were absent.
- `docs/Frontend_ambiguities.md:58-59` names OneKhusa checkout/status/receipt endpoints.
- `docs/project-specification.md:45`, `52`, `477-485`, `553-559` names OneKhusa and its checkout/verification/webhook endpoints.
- `docs/spec-sync/Project_Specification__Malawian_Digital_Vote_Hosting___Analytics_Platform.md:42`, `325-379` names OneKhusa and its endpoint practices.
- `docs/spec-sync/v4-delta.md:28`, `98-100` names the old gateway and replaces it with OneKhusa.
- `docs/spec-sync/frontend-plan.md:197-203` says to replace OneKhusa wording with OneKhusa and keep integration disabled.
- `docs/spec-sync/frontend-traceability.md:45-46` records that active UI contains no old-gateway brand and that OneKhusa remains unverified.

No source comment or active UI translation names OneKhusa. The old gateway name remains in historical/specification documentation and F12’s manual/integration notes.

## Recommended next action

1. Obtain the OneKhusa research pack and approved backend contract before changing frontend code.
2. Replace the F12 fake `startPayment()` behavior and local receipt with approved OneKhusa checkout/status/receipt calls.
3. Add a billing status client and MSW handler only after the approved status endpoint/schema is added to `docs/api-reference.md`.
4. Replace `host.plan === "PAYMENT_REQUIRED"` with the approved backend field/message key, or delete the assumption if it is not part of the OneKhusa contract.
5. Adapt the provider badges and billing copy to approved OneKhusa wording/providers; do not invent provider claims.
6. Keep the disabled environment kill switch and the `/host/billing` route shell until OneKhusa integration is explicitly enabled.
7. Update `docs/screens.md`, `docs/Frontend_ambiguities.md`, `docs/DEPLOYMENT.md` and the F12 follow-up documentation after the contract is approved.

## Changes needed outside frontend

- Backend/contract: approved OneKhusa checkout, status, receipt and webhook endpoints with request/response schemas.
- Backend: approved host payment-required field or message key.
- Backend: provider/product/pricing data and OneKhusa account configuration.
- Integration pack: approved OneKhusa wording, provider badges and claims.
- No frontend code change is needed for this verification report.

## Manual steps

- Supply the OneKhusa research pack and approved wording.
- Supply the refreshed backend API reference and response schemas.
- Decide whether `host.plan === "PAYMENT_REQUIRED"` remains or is replaced.
- Configure the payment flag only in a controlled environment after the backend contract exists.
- Verify real checkout, status transitions, retry and receipt behavior against the approved backend.

## Command evidence

Read-only commands run:

- `git branch --show-current` -> `fix/ambiguity-fixes`
- `git log --all --oneline -i --grep=billing` -> `ca174a1`, `7cc363d` and other historical billing matches
- `git log --all --oneline -i --grep='F12'` -> F12/billing commits including `7cc363d` and `ca174a1`
- `git log --all --oneline -- src/components/host/BillingPage.tsx src/components/host/PaymentGateDialog.tsx src/app/host/billing/page.tsx` -> billing commits `7cc363d` and `ca174a1`
- `git status --short` before report creation -> clean
- `git status --short` after report creation -> only `?? docs/verification/payments-legacy-inventory.md`
- A status-path check confirmed no path starts with `../`.

## One-sentence conclusion

F12’s frontend billing shell, feature gate, status placeholder, navigation and tests were run, but no real payment/checkout integration was implemented or verified.
