# Master UI Audit Report

## Overall verdict: PASS — READY FOR INTEGRATION TESTING

All audited flows across Rounds 1–11 pass. Round 11 verified `FIX-R11-F1`: `/s/does-not-exist-123` and its `ballot`, `vote`, `results`, and `success` sub-routes return **true HTTP `404`** with **0** `Date.now()` and **0** URL-data/`<Suspense>` console errors. `FIX-R11-F2` is also verified: Sign In and Forgot Password show **zero** pre-input warning hints, while Sign Up Step 2 warnings use **`#BA5C2D`** with white text at **4.51:1** WCAG AA contrast, show zero red errors on arrival, and switch to red on invalid submit. `OBS-8-1` remains historical and VERIFIED FIXED. No open code defects remain.

## Verified fixed

| ID / area | Latest status | Evidence |
|---|---|---|
| P0-1 invitation status | VERIFIED FIXED | Boolean `queuePending` and configured daily capacity verified in prior evidence. |
| P1-1 Snackbar | VERIFIED FIXED | Initially hidden; one Snackbar after trigger. |
| P1-2 ShareLink | VERIFIED FIXED | No clipping on Desktop or Mobile. |
| P1-3 filter chip | VERIFIED FIXED | `aria-pressed` changes cleanly. |
| P1-4 zero-station host | VERIFIED FIXED | Real Round 5 verification; zero stations and expected icon/FAB state. |
| P1-5 not-found route | VERIFIED FIXED | Round 11: HTTP `404` (raw and Chromium) for `/s/does-not-exist-123` and all nested sub-routes; clean not-found UI. |
| P1-6 Suspense warnings | VERIFIED FIXED | Zero `params`/`searchParams` outside-Suspense warnings in Rounds 6, 7, 10 and 11. |
| P1-7 automatic favicon/MSW warnings | VERIFIED FIXED | Zero automatic favicon 404s and duplicate MSW warnings; direct `/favicon.ico` HTTP 200. |
| P2-1 roster i18n | VERIFIED FIXED | Translated validation messages; no raw roster keys. |
| Roster formula sanitization | VERIFIED FIXED | Formula prefixes stripped in preview/export (`SUM(1,1)`, no leading `=`). |
| Roster pagination | VERIFIED FIXED | HTTP 200 with `members`, `counts`, `total`, `page`, `pageSize`. |
| Restricted roster lock | VERIFIED FIXED | OPEN roster writes rejected with HTTP 403 and `errors.roster.locked`. |
| Live analytics | VERIFIED FIXED | Open and Restricted analytics, audit, and export checks passed. |
| Multi-category ballot/results | VERIFIED FIXED | Prior ballot submission and immediate-results checks passed. |
| Round 6 Back to Sign In | VERIFIED FIXED | `/verify-email-verified` and `/reset-success` open the Sign In dialog on Desktop and Mobile. |
| Cloudinary signed-upload contract | VERIFIED FIXED | Sign HTTP 200 (`overwrite` boolean); Cloudinary uploads HTTP 200. |
| Cloudinary delivery URL format | VERIFIED FIXED | `t_ballot_card_thumb` / `t_ballot_card_placeholder`; HTTP 200 with zero `x-cld-error`. |
| Ballot photo rendering | VERIFIED FIXED | Candidate A image complete with `naturalWidth > 0` on Desktop and Mobile; zero broken images. |
| Ballot selection blur | VERIFIED FIXED | `blur(2px)` after settle, back to `none` on switch; checkmark visible. |
| Direct favicon route | VERIFIED FIXED | `GET /favicon.ico` HTTP 200, `image/x-icon`, 509 bytes. |
| Raw i18n keys | VERIFIED FIXED | Zero raw keys in Rounds 7, 8, 10 and 11. |
| Rate-limit hygiene | VERIFIED FIXED | `429` count `0`; `RATE_LIMIT_RESTORED: YES`; override only while `APP_ENV=development` (Rounds 7, 8, 10, 11). |
| Round 8 `AUTH-UX-1` error scoping | VERIFIED FIXED | Sign In error only on Sign In; clears on mode change. |
| Round 8 `AUTH-UX-2` input focus | VERIFIED FIXED | Real typing kept focus and values isolated; unique DOM IDs. |
| Round 8 `AUTH-UX-3` Step 2 heading | VERIFIED FIXED | Exactly one visible “Step 2 of 2” and “Step 1 of 2”. |
| Round 9 `FIX-R9-F1` controls | VERIFIED FIXED | Upload/Edit buttons, Add Candidate category context, verification-sent controls, zero fake controls. |
| Round 9 `FIX-R9-F2` amber → red | VERIFIED FIXED | Amber hint then red `rgb(214, 38, 0)` on submit, `role="alert"`. |
| Round 9 `FIX-R9-F2` `OBS-8-1` | **VERIFIED FIXED (historical)** | Zero red field errors on Step 2 arrival for both account types and viewports. Not open. |
| Round 10 `FIX-R10-F1` Excel `Email` header | VERIFIED FIXED | `2 valid, 1 invalid, 0 duplicates`; `SUM(1,1)`; translated invalid email; import HTTP 200. |
| Round 10 `FIX-R10-F1` Excel hyperlink | VERIFIED FIXED | ExcelJS `{ text, hyperlink: "mailto:…" }` extracted; no `[object Object]`; persisted. |
| Round 10 `FIX-R10-F1` missing headers | VERIFIED FIXED | Visible translated banner instead of a silent empty preview. |
| Round 10 `FIX-R10-F1` BOM CSV | VERIFIED FIXED | UTF-8 BOM CSV previews `1 valid`. |
| Round 10 `FIX-R10-F1` Step 3 saved members | VERIFIED FIXED | Manual add HTTP 201; confirmation and saved member visible in Step 3; persisted; CSV safe. |
| Round 10 `FIX-R10-F1` `<Suspense>`/URL-data | VERIFIED FIXED | 0 URL-data errors on all host routes. |
| Round 11 `FIX-R11-F1` true 404 | VERIFIED FIXED | 5/5 public routes: raw HTTP `404` and Chromium document `404`; not-found UI; 0 `Date.now()`; 0 URL-data/Suspense errors. |
| Round 11 `FIX-R11-F2` Sign In clean | VERIFIED FIXED | 0 warning elements, 0 `#BA5C2D`, 0 `#F89B37`, 0 old amber, 0 red errors before input, Desktop and Mobile. |
| Round 11 `FIX-R11-F2` Forgot Password clean | VERIFIED FIXED | 0 pre-input warning hints or errors. |
| Round 11 `FIX-R11-F2` Sign Up warning styling | VERIFIED FIXED | `#BA5C2D` background with white text; 3 elements/case; 0 `#F89B37`; contrast 4.51:1; red on submit; `OBS-8-1` still fixed. |

## Open code defects and regressions

None. All Round 11 target checks pass.

**Non-blocking dev-only observation:** the four nested 404 routes emit 10 Next.js “Could not validate `instant`” / “validate instant UI” console errors (2 per route); the base `/s/does-not-exist-123` emits none. They do not affect the true HTTP `404`, and they are not `Date.now()`, URL-data, or `<Suspense>` errors. The implementation log documents them as a dev-only diagnostic for opted-out routes that intentionally call `notFound()`.

## Pre-deploy owner items

| Area | Required follow-up |
|---|---|
| Production proxy | Configure `API_PROXY_SECRET` for production. |
| Runtime parity | Verify Node 22 parity before CI/deploy. |
| Optional dev-DB cleanup | Delete the 2 synthetic Round 9 test hosts and their 2 stations (plus dependent roster rows) when no longer needed. Their generated passwords were never saved. Requires explicit owner approval; nothing was deleted by the audit. |
| Fixtures gitignore choice | `integration/ui-audit/fixtures/` is intentionally not ignored, so generated fixtures show as untracked. Decide whether to commit them as evidence or add a narrow ignore rule. No credential file is unignored. |

## Round 11 results

Visible Chromium (`headless: false`), Desktop `1280x800` and Mobile `390x844`; `APP_ENV=development`; `ENABLE_EMAIL_VERIFICATION=true`; no signup submitted (no email, no DB writes).

| Test | Result |
|---|---|
| A — public 404 + console | **PASS** — base and 4 nested routes all HTTP `404` (raw + Chromium); 0 `Date.now()`; 0 URL-data/Suspense; clean not-found UI. One existing `OPEN` station spot-checked at HTTP `200`. |
| B — Sign In pre-input warnings | **PASS** — 0 warning elements/colors on Desktop and Mobile; red `role="alert"` on empty submit; error clears when switching to Sign Up; Forgot Password also 0. |
| C — Sign Up Step 2 warnings | **PASS** — `#BA5C2D` background with white text; 0 `#F89B37`; contrast 4.51:1; 0 red on arrival; 1 Step 2 indicator; red on submit. |
| D — regression | **PASS** — favicon HTTP `200`; 0 unexpected console errors; 0 page errors; 0 MSW warnings; 0 raw keys; 0 `429`; 0 mobile overflow. Host routes skipped for auth (no existing verified session, no signup). |

Round 11 screenshots: [Public 404, Desktop](./screenshots/18-public-404-desktop.png), [Sign In clean, Desktop](./screenshots/18-signin-clean-no-warnings-desktop.png), [Sign In clean, Mobile](./screenshots/18-signin-clean-no-warnings-mobile.png), [Sign In red submit](./screenshots/18-signin-red-submit-desktop.png), [Sign Up Step 2 warnings, Desktop](./screenshots/18-signup-step2-ba5c2d-desktop.png), [Sign Up Step 2 warnings, Mobile](./screenshots/18-signup-step2-ba5c2d-mobile.png), [Sign Up red submit](./screenshots/18-signup-step2-red-submit-desktop.png). Details: [Round 11 closure](./18-round11-closure.md).

## Round 10 results

| Check | Result |
|---|---|
| Direct / proxied health | HTTP `200` / HTTP `200` |
| Excel `Email` header | PASS — `2 valid, 1 invalid, 0 duplicates`; `SUM(1,1)`; translated invalid email; import HTTP 200 |
| Excel `Email Address` + hyperlink + formula | PASS — `hyper@example.test`; no `[object Object]`; persists after reload |
| Missing headers / BOM CSV / `.xls` | PASS — translated banner; BOM `1 valid`; `.xls` rejected |
| Step 3 manual add | PASS — HTTP 201; confirmation; saved member visible inside Step 3 |
| Persistence / CSV export | PASS — HTTP 200; 5 members; 0 dangerous-prefix cells; 0 token-like cells |
| Host-route Suspense/URL-data | PASS — 0 errors |
| `/s/does-not-exist-123` | HTTP `200` + 1 `Date.now()` console error in Round 10 → **RESOLVED in Round 11: HTTP 404 + 0 errors** |
| `429` / restoration / cleanup | `0` / `RATE_LIMIT_RESTORED: YES` / ports closed, `.env.local` restored |

## Round 9 results

| Check | Result |
|---|---|
| Upload buttons / Edit buttons / Add Candidate category | PASS |
| Verification-sent controls / app-wide controls | PASS |
| Amber → Red Sign In | PASS |
| `OBS-8-1` | PASS in Round 9; historical and VERIFIED FIXED |
| Manual member add | PASS — HTTP 201, persisted, duplicate HTTP 409 translated |
| Excel `.xlsx` upload | PARTIAL in Round 9 (`Email` header unmapped) → **PASS in Round 10** |
| Persistence / CSV export | PASS |
| Suspense/URL-data console | 1 URL-data error on `/host/stations/[id]` in Round 9 → **0 in Round 10** |
| `429` / restoration / cleanup | `0` / `RATE_LIMIT_RESTORED: YES` / ports closed, `.env.local` restored |

Round 9 screenshots: [Amber Sign In](./screenshots/16-signin-amber-desktop.png), [Red Sign In error](./screenshots/16-signin-red-error-desktop.png), [Step 2 clean arrival](./screenshots/16-signup-step2-clean-desktop.png), [Verify pending Desktop](./screenshots/16-verify-pending-desktop.png), [Verify pending Mobile](./screenshots/16-verify-pending-mobile.png), [Logo upload button](./screenshots/16-logo-upload-button-desktop.png), [Add Candidate Desktop](./screenshots/16-add-candidate-modal-desktop.png), [Add Candidate Mobile](./screenshots/16-add-candidate-modal-mobile.png), [Candidate Edit button](./screenshots/16-candidate-edit-button-desktop.png), [Roster Desktop](./screenshots/16-roster-manual-and-excel-desktop.png), [Roster Mobile](./screenshots/16-roster-manual-and-excel-mobile.png), [Excel error state](./screenshots/16-excel-upload-error-desktop.png). Details: [Round 9 report](./16-round9-polish-and-roster-check.md).

## Round 8 results

| Check | Result |
|---|---|
| `AUTH-UX-1` error scoping — Desktop / Mobile | PASS |
| `AUTH-UX-2` Email focus isolation | PASS |
| `AUTH-UX-3` heading counts | PASS |
| `/?auth=signin` deep link | PASS |
| Direct / proxied health | HTTP `200` / HTTP `200` |
| `ENABLE_EMAIL_VERIFICATION` | `false` at the time (no signup submitted) |
| `429` / restoration | `0` / `RATE_LIMIT_RESTORED: YES` |
| Regression spot check | 4 intentional `401`s; 0 page errors; 0 Suspense warnings; 0 raw i18n; no mobile overflow |
| `OBS-8-1` | Historical; **VERIFIED FIXED in Round 9** |

## Round 7 results

| Check | Result |
|---|---|
| Direct and proxied health | HTTP 200 / HTTP 200 |
| Group logo / Candidate A upload | Sign HTTP 200 (`overwrite` boolean); Cloudinary HTTP 200; delivery HTTP 200 |
| Delivery probes (`t_ballot_card_thumb`, `t_ballot_card_placeholder`) | HTTP 200, zero `x-cld-error`, `naturalWidth` 320/320/400 |
| All observed `res.cloudinary.com` responses | 8/8 HTTP 200, zero `x-cld-error` |
| Ballot Candidate A image (Desktop / Mobile) | `complete=true`, `naturalWidth=213` / `162`, zero broken images |
| Selection checkmark and effective blur | `0px` → `2px` selected → `0px` after switching |
| Direct `/favicon.ico` | HTTP 200, `image/x-icon`, 509 bytes |
| `/s/does-not-exist-123` | HTTP 404 in Round 7; HTTP 200 observed in Round 10; **true HTTP 404 restored in Round 11** |
| Automatic favicon 404 / duplicate MSW / params warnings | 0 / 0 / 0 |
| Raw i18n / `429` / restoration | 0 / 0 / `RATE_LIMIT_RESTORED: YES` |
| Development ports 8787/3000 | Stopped and verified not listening |

## Round 6 results (historical)

| Check | Result |
|---|---|
| Back to Sign In deep links | PASS on Desktop and Mobile |
| Signed-upload contract | Sign HTTP 200 (`overwrite` boolean); Cloudinary HTTP 200 |
| Cloudinary image delivery | BLOCKED in Round 6 (HTTP 401); fixed and re-verified in Round 7 |
| Ballot photo rendering / effective blur | BLOCKED in Round 6; fixed and verified in Round 7 |
| Direct `/favicon.ico` | HTTP 404 in Round 6; fixed and verified in Round 7 |

## Screenshots

- [Public 404, Desktop (Round 11)](./screenshots/18-public-404-desktop.png)
- [Sign In clean, Desktop (Round 11)](./screenshots/18-signin-clean-no-warnings-desktop.png)
- [Sign In clean, Mobile (Round 11)](./screenshots/18-signin-clean-no-warnings-mobile.png)
- [Sign In red submit (Round 11)](./screenshots/18-signin-red-submit-desktop.png)
- [Sign Up Step 2 warnings, Desktop (Round 11)](./screenshots/18-signup-step2-ba5c2d-desktop.png)
- [Sign Up Step 2 warnings, Mobile (Round 11)](./screenshots/18-signup-step2-ba5c2d-mobile.png)
- [Sign Up red submit (Round 11)](./screenshots/18-signup-step2-red-submit-desktop.png)
- [Excel `Email` header preview, Desktop (Round 10)](./screenshots/17-excel-email-header-preview-desktop.png)
- [Missing-header error banner, Desktop (Round 10)](./screenshots/17-excel-missing-headers-error-desktop.png)
- [Saved members inside Step 3, Desktop (Round 10)](./screenshots/17-step3-saved-members-desktop.png)
- [Saved members inside Step 3, Mobile (Round 10)](./screenshots/17-step3-saved-members-mobile.png)
- [Roster with manual + Excel members, Desktop (Round 9)](./screenshots/16-roster-manual-and-excel-desktop.png)
- [Roster with manual + Excel members, Mobile (Round 9)](./screenshots/16-roster-manual-and-excel-mobile.png)
- [Add Candidate modal, Desktop (Round 9)](./screenshots/16-add-candidate-modal-desktop.png)
- [Amber Sign In hints, Desktop (Round 9)](./screenshots/16-signin-amber-desktop.png)
- [Auth Sign In error, Desktop (Round 8)](./screenshots/15-auth-signin-error-desktop.png)
- [Auth Sign Up Step 2, Desktop (Round 8)](./screenshots/15-auth-signup-step2-desktop.png)
- [Auth Sign Up Step 2, Mobile (Round 8)](./screenshots/15-auth-signup-step2-mobile.png)
- [Ballot photo loaded, Desktop (Round 7)](./screenshots/14-ballot-photo-loaded-desktop.png)
- [Ballot photo blur, Desktop (Round 7)](./screenshots/14-ballot-photo-blur-desktop.png)
- [Ballot photo blur, Mobile (Round 7)](./screenshots/14-ballot-photo-blur-mobile.png)
- [Back to Sign In Desktop (Round 6)](./screenshots/13-back-to-signin-desktop.png)
- [Back to Sign In Mobile (Round 6)](./screenshots/13-back-to-signin-mobile.png)
- [P1-4 Desktop](./screenshots/12-host-empty-desktop.png)
- [P1-4 Mobile](./screenshots/12-host-empty-mobile.png)

Detailed evidence: [Round 11 closure](./18-round11-closure.md), [Round 10 closure](./17-round10-closure.md), [Round 9 report](./16-round9-polish-and-roster-check.md), [Round 8 closure](./15-round8-auth-modal-closure.md), [Round 7 closure](./14-round7-closure.md), [Round 6 closure](./13-round6-closure.md), [Round 5 closure](./12-round5-closure.md), and [Station Detail & Analytics](./05-station-and-analytics-report.md).
