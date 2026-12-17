# Master UI Audit Report

Audit scope: reports `00` through `06` in `integration/ui-audit/`. Report `05` was not present. Findings below use the latest evidence where reports conflict; for example, the `00` report's early “email not implemented” note is superseded by the successful Brevo verification and invitation checks in `02`, `04`, and `06`.

## Executive summary

**Overall verdict: NEEDS UI FIXES.** The core host and voter flows work, including verified host sign-in, both station modes, ballot submission, and duplicate-vote rejection. No uncaught page exceptions or failed network requests were recorded in the latest voter audit. The highest-priority active defect is the invitation-status API contract mismatch: the dispatch UI claims invitation dispatch is unavailable and omits the configured capacity notice even though dispatch itself succeeds.

The page matrix counts **20 distinct route/screen entries** checked at two viewports (**40 route-viewport outcomes**). The totals describe the worst observed outcome per viewport, not every individual component check:

| Outcome | Viewport checks | Summary |
|---|---:|---|
| PASS | 30 | Page or flow rendered and behaved as expected. |
| VISUAL ISSUE | 8 | Four route/screen entries had an active copy, visual, or routing-status issue at both sizes. |
| BROKEN | 2 | The component showcase Snackbar behavior is broken at both sizes. |

These are audit outcomes, not a claim that the 27 discovered routes were all exercised. The standalone public results route was not separately checked because both tested stations showed results-unavailable confirmations.

## Page-by-page matrix

| Route / screen | Desktop | Mobile | Console / network notes | Screenshots |
|---|---|---|---|---|
| `/` Landing and host auth entry | VISUAL ISSUE | VISUAL ISSUE | Historical QueryClient runtime crash is fixed. A favicon/resource 404 and MSW initialization warning remain in startup/auth runs. | [Desktop](./screenshots/landing-desktop.png), [mobile](./screenshots/landing-mobile.png), [sign-in](./screenshots/auth-signin-desktop.png), [sign-up](./screenshots/auth-signup-form-desktop.png) |
| `/dev/components` | BROKEN | BROKEN | Desktop favicon 404; no failed requests or uncaught page errors. | [Desktop](./screenshots/components-desktop.png), [mobile](./screenshots/components-mobile.png), [Snackbar desktop](./screenshots/components-desktop-snackbar.png), [mobile](./screenshots/components-mobile-snackbar.png) |
| `/forgot-password` | PASS | PASS | Submission redirected to `/check-email`; earlier 503 wiring problem was repaired. | [Desktop](./screenshots/forgot-password-desktop.png), [mobile](./screenshots/forgot-password-mobile.png) |
| `/check-email` | PASS | PASS | Render and confirmation state passed. | [Desktop](./screenshots/check-email-desktop.png), [mobile](./screenshots/check-email-mobile.png) |
| `/reset-password` | PASS | PASS | Render check passed. | [Desktop](./screenshots/reset-password-desktop.png), [mobile](./screenshots/reset-password-mobile.png) |
| `/reset-success` | PASS | PASS | Render check passed. | [Desktop](./screenshots/reset-success-desktop.png), [mobile](./screenshots/reset-success-mobile.png) |
| `/reset-link-expired` | PASS | PASS | Render check passed. | [Desktop](./screenshots/reset-link-expired-desktop.png), [mobile](./screenshots/reset-link-expired-mobile.png) |
| `/verify-email-pending` | PASS | PASS | Resend/verification wiring was exercised successfully in the later auth audit. | [Desktop](./screenshots/verify-email-pending-desktop.png), [mobile](./screenshots/verify-email-pending-mobile.png) |
| `/verify-email` | PASS | PASS | Render and successful verification were exercised; no token is reproduced here. | [Desktop](./screenshots/verify-email-no-token-desktop.png), [mobile](./screenshots/verify-email-no-token-mobile.png) |
| `/verify-email-verified` | PASS | PASS | Render check passed. | [Desktop](./screenshots/verify-email-verified-desktop.png), [mobile](./screenshots/verify-email-verified-mobile.png) |
| `/verification-link-expired` | PASS | PASS | Render check passed. | [Desktop](./screenshots/verification-link-expired-desktop.png), [mobile](./screenshots/verification-link-expired-mobile.png) |
| `/host` Dashboard | VISUAL ISSUE | VISUAL ISSUE | One resource 404 in the dashboard audit; no failed requests or uncaught page errors. Empty-state icon is visually incorrect; populated state and FAB pass. | [Empty desktop](./screenshots/03-dashboard-empty-desktop-desktop.png), [empty mobile](./screenshots/03-dashboard-empty-mobile-mobile.png), [populated desktop](./screenshots/04-dashboard-populated-desktop.png), [populated mobile](./screenshots/04-dashboard-populated-mobile.png) |
| `/host/profile` | PASS | PASS | Delete dialog was opened and cancelled; logout/protected-route redirect passed. | [Desktop](./screenshots/03-profile-desktop-desktop.png), [mobile](./screenshots/03-profile-mobile-mobile.png), [delete dialog](./screenshots/03-profile-delete-dialog-desktop.png) |
| `/host/billing` | PASS | PASS | Disabled placeholder rendered; no PayChangu references or payment failures. | [Desktop](./screenshots/03-billing-desktop-desktop.png), [mobile](./screenshots/03-billing-mobile-mobile.png) |
| `/host/stations/new` Restricted and Open wizard | VISUAL ISSUE | VISUAL ISSUE | Raw roster translation key and invitation-status contract mismatch; repeated Next URL-data warnings; one resource 404. No failed requests or uncaught exceptions. | [Restricted desktop](./screenshots/04-restricted-group-details-desktop.png), [restricted mobile](./screenshots/04-restricted-group-details-mobile.png), [Open desktop](./screenshots/04-open-group-details-desktop.png), [Open mobile](./screenshots/04-open-group-details-mobile.png) |
| `/s/<openPublicId>/ballot` Open ballot | PASS | PASS | Next URL-data warnings; no overflow, broken images, raw keys, or failed requests. One category limited multi-category coverage. | [Initial desktop](./screenshots/06-open-ballot-initial-desktop.png), [initial mobile](./screenshots/06-open-ballot-initial-mobile.png), [selected mobile](./screenshots/06-open-candidate-b-mobile-mobile.png) |
| `/s/<openPublicId>/success` Open post-vote confirmation | PASS | PASS | HTTP 200; confirmation says results are not verified. | [Desktop](./screenshots/06-open-post-vote-desktop.png), [mobile](./screenshots/06-open-post-vote-mobile.png) |
| `/s/<restrictedPublicId>/vote` Restricted sign-in and ballot | PASS | PASS | Next URL-data warnings; expected invalid-credentials response was HTTP 401. Real sign-in and ballot submission passed. | [Sign-in desktop](./screenshots/06-restricted-sign-in-desktop.png), [sign-in mobile](./screenshots/06-restricted-sign-in-mobile.png), [error desktop](./screenshots/06-restricted-invalid-sign-in-desktop.png), [error mobile](./screenshots/06-restricted-invalid-sign-in-mobile.png), [ballot desktop](./screenshots/06-restricted-candidate-b-desktop-desktop.png), [ballot mobile](./screenshots/06-restricted-candidate-b-mobile-mobile.png) |
| `/s/<restrictedPublicId>/success` Restricted post-vote confirmation | PASS | PASS | HTTP 200; confirmation says results will be available when voting ends. | [Desktop](./screenshots/06-restricted-post-vote-desktop.png), [mobile](./screenshots/06-restricted-post-vote-mobile.png) |
| `/s/does-not-exist-123` Not found | VISUAL ISSUE | VISUAL ISSUE | “Page not found” rendered without a crash, but the page response was HTTP 200 rather than 404. | [Desktop](./screenshots/06-not-found-desktop.png), [mobile](./screenshots/06-not-found-mobile.png) |

## Prioritized defect register

### P0 — Crashes / broken flows / API contract mismatches

| ID | Route and evidence | Status / message key | Likely layer | Impact |
|---|---|---|---|---|
| P0-1 | `/host/stations/new`; `GET /api/v1/host/stations/:stationId/invitations/status` | HTTP 200, but `queuePending` is returned as a numeric count while the frontend Zod schema requires a boolean. The `DispatchPanel` consequently falls back to `errors.dispatch.notConfigured` (“Invitation dispatch is temporarily unavailable”) and does not render the configured 300/day capacity. The separate `POST /api/v1/host/stations/:stationId/invitations/dispatch` returned HTTP 200. | Cross-layer contract mismatch; backend response shape is the likely source, frontend schema/handling is the other contract boundary. | The host sees a false unavailable state and cannot see daily capacity, despite successful dispatch. Fix the contract and add a response-schema test. |

No active crash or failed core voter flow was found. The landing QueryClient runtime crash described in `00` is marked fixed and was not reproduced in later audits.

### P1 — Visual, layout and design system issues

| ID | Route / viewport | Finding |
|---|---|---|
| P1-1 | `/dev/components`, desktop and mobile | Snackbar is visible before interaction; clicking “Show snackbar” creates a second Snackbar at the same fixed position, overlapping content. Classified BROKEN for this showcase page. |
| P1-2 | `/dev/components`, desktop and mobile | Share-link value is clipped: 185px of text versus 68px available on desktop and 102px on mobile. |
| P1-3 | `/dev/components`, desktop and mobile | Selected filter chip click leaves `aria-pressed="true"` unchanged; showcase handler is a no-op. |
| P1-4 | `/host`, desktop and mobile | Empty-state vote graphic uses Carbon Black at full opacity and 24px rather than a low-opacity Alabaster Grey treatment; dashboard selector targets `material-symbols-rounded` while the rendered icon is `material-symbols-outlined`. |
| P1-5 | `/s/does-not-exist-123` | Not-found content is clean, but the document response is HTTP 200 instead of 404. |
| P1-6 | Public station and wizard routes | Next.js repeatedly warns that URL data (`params`/`searchParams`) is used outside `<Suspense>` on `/s/[publicId]`, `/s/[publicId]/ballot`, `/s/[publicId]/vote`, `/s/[publicId]/success`, and `/host/stations/new`. No uncaught page errors were recorded, but navigation may be slower. |
| P1-7 | Shared resource / development configuration | Favicon/resource 404s recur in the landing, component, dashboard, wizard, and voter runs. The voter run also reports that `API_PROXY_SECRET` is not configured and the proxy header is omitted; requests still completed. |

Across the audited screens, the expected palette tokens and Commissioner font rendered correctly in the component showcase; no horizontal overflow or broken page images were detected. Voter candidate cards used placeholders. Selection checkmarks and outlines worked, but blur could not be verified without candidate photos. Each saved station has one category, so incomplete selection across multiple categories was not tested.

### P2 — Copy, i18n and v3/v4 synchronization

| ID | Route / evidence | Finding |
|---|---|---|
| P2-1 | `/host/stations/new`, roster CSV validation | Invalid email reason leaks raw key `roster.reason.invalid_email` on desktop and mobile; console reports missing translation. |
| P2-2 | Route inventory, landing/auth, billing | No v3 voter-registration, approval-queue, phone-sign-in, or mobile-only-gate screens were found. No PayChangu copy was present. The discovered routes and inspected host copy are consistent with the v4 roster/dispatch and email-plus-token model. |

## Brevo email and media notes

- **Host verification:** `02` records valid Brevo configuration, migrations applied, queue processor success (`sent=2`, `failed=0`, `retried=0`), and verification jobs with `SENT` status and no `last_error`. The test host was later successfully verified.
- **Restricted invitation:** `04` records dispatch HTTP 200 and one invitation job `SENT` with no `last_error`. In `06`, the recipient successfully used the invitation to enter and submit a Restricted ballot. The token was entered directly by the user and is not included in this report.
- **Media:** Cloudinary credentials were present in the `04` environment check. No external upload was attempted; voter cards display image placeholders. There is no evidence of a missing local Cloudinary configuration, but actual photo upload behavior remains unverified.
- **Email configuration note:** The initial `00` statement that email delivery was not implemented is historical and superseded by the later Brevo checks.

## Recommended fix order

1. Reconcile `queuePending` across the backend response and frontend schema (boolean versus numeric count); add a contract test and verify the 300/day notice renders while dispatch remains healthy.
2. Fix the dotted roster translation key lookup and add a raw-i18n leak regression check.
3. Repair the component showcase Snackbar lifecycle, chip handler, and Share link input sizing; correct the dashboard empty-state icon selector/token styling.
4. Ensure not-found responses carry HTTP 404; address Next URL-data/Suspense warnings and the recurring favicon 404.
5. Configure the local proxy secret if required by the intended development setup; confirm MSW starts only once and rerun the audits.
6. After fixes, repeat the complete desktop/mobile pack under the project’s expected Node 22 runtime. The audits ran under Node 26.13.1 (pnpm 12.4.1).

## Screenshot and worktree verification

The audit screenshot pack now includes report `05` evidence for Station Detail, Roster, and Live Analytics at Desktop and Mobile viewports. The Live Analytics view was also inspected, but remained unavailable with an unexpected-error state.

Both audit dev servers were stopped after verifying their listening processes: frontend port 3000 and backend port 8787 are no longer listening.

`git status --short` was run from `L:\voting-app`. The worktree does **not** have zero changes in `backend/` and `frontend/`: it already shows modified and untracked files in both applications, matching the prior audit/session work. This report task edited only `integration/ui-audit/`; those pre-existing application changes were not altered or reverted.

## Fix Verification Results

| ID | Result | Verification evidence |
|---|---|---|
| P0-1 | VERIFIED FIXED | Visible-browser verification completed. |
| P1-1 | VERIFIED FIXED | Visible-browser verification completed. |
| P1-2 | VERIFIED FIXED | Visible-browser verification completed. |
| P1-3 | VERIFIED FIXED | Visible-browser verification completed. |
| P1-4 | REMAINING | Fresh-host signup did not reach the host dashboard; the empty-state graphic could not be verified in this run. |
| P1-5 | VERIFIED FIXED | Not-found route and HTTP response verified. |
| P1-6 | VERIFIED FIXED | Visible-browser verification completed. |
| P1-7 | VERIFIED FIXED | No `/favicon.ico` 404s or duplicate MSW initialization warnings in visited pages. |
| P2-1 | VERIFIED FIXED | Visible-browser verification completed. |

**Updated totals:** 10 route/feature areas audited, including report 05; 8 defects verified fixed and 1 remain. Report 05 was generated for Station Detail, Roster, and Live Analytics at Desktop and Mobile viewports.
