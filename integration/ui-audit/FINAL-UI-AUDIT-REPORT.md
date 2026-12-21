# Master UI Audit Report

## Overall verdict: PASS for the audited UI flows — one Round 10 follow-up on the public 404 route

All audited UI flows across Rounds 1–10 pass, except one item that needs an owner decision: `/s/does-not-exist-123` renders the correct “Page not found” UI but returns HTTP `200` in dev (expected `404`) and logs one Next.js `Date.now()` blocking-prerender console error. Round 10 verified `FIX-R10-F1`: Excel `.xlsx` roster upload is now fully working (`Email` header, `Email Address` header, ExcelJS `mailto:` hyperlink cells, formula cells, missing-header banner, UTF-8 BOM CSV, `.xls` still rejected), and there are **0** Next.js `instant-shell-url-data` / `params or searchParams accessed outside of <Suspense>` errors on `/host`, `/host/stations/new`, `/host/stations/[id]`, its Roster and Analytics tabs, or the public route. `OBS-8-1` is historical and VERIFIED FIXED in Round 9; it is not open for follow-up.

## Verified fixed

| ID / area | Latest status | Evidence |
|---|---|---|
| P0-1 invitation status | VERIFIED FIXED | Boolean `queuePending` and configured daily capacity were verified in prior audit evidence. |
| P1-1 Snackbar | VERIFIED FIXED | Initially hidden; one Snackbar after trigger. |
| P1-2 ShareLink | VERIFIED FIXED | No clipping on Desktop or Mobile. |
| P1-3 filter chip | VERIFIED FIXED | `aria-pressed` changes cleanly. |
| P1-4 zero-station host | VERIFIED FIXED | Real Round 5 verification; zero stations and expected icon styles/FAB state. |
| P1-5 not-found route | UI VERIFIED FIXED; HTTP status follow-up | `/s/does-not-exist-123` renders the not-found UI; HTTP status is now `200` in dev (see Round 10 follow-up). |
| P1-6 Suspense warnings | VERIFIED FIXED | Zero `params`/`searchParams` outside-Suspense warnings in Rounds 6, 7 and 10. |
| P1-7 automatic favicon/MSW warnings | VERIFIED FIXED | Zero automatic favicon 404s and duplicate MSW warnings in Round 7; direct `/favicon.ico` returns HTTP 200. |
| P2-1 roster i18n | VERIFIED FIXED | Translated validation messages; no raw roster keys in prior or Round 10 evidence. |
| Roster formula sanitization | VERIFIED FIXED | Formula prefixes stripped in preview/export (`SUM(1,1)`, no leading `=`). |
| Roster pagination | VERIFIED FIXED | HTTP 200 with `members`, `counts`, `total`, `page`, `pageSize`; no pagination Zod issues. |
| Restricted roster lock | VERIFIED FIXED | OPEN roster writes rejected with HTTP 403 and `errors.roster.locked`. |
| Live analytics | VERIFIED FIXED | Open and Restricted live analytics, audit, and export checks passed in earlier rounds. |
| Multi-category ballot/results | VERIFIED FIXED | Prior ballot submission and immediate-results checks passed. |
| Round 6 Back to Sign In | VERIFIED FIXED | Both `/verify-email-verified` and `/reset-success` opened the Sign In dialog on Desktop and Mobile. |
| Cloudinary signed-upload contract | VERIFIED FIXED | Both `/uploads/sign` responses HTTP 200, `typeof overwrite` boolean; both `api.cloudinary.com` uploads HTTP 200. |
| Cloudinary delivery URL format | VERIFIED FIXED | Delivery helper emits `t_ballot_card_thumb` / `t_ballot_card_placeholder`; all delivered HTTP 200 with zero `x-cld-error`. |
| Ballot photo rendering | VERIFIED FIXED | Candidate A `<img>` complete with `naturalWidth > 0` on Desktop and Mobile; zero broken images. |
| Ballot selection blur | VERIFIED FIXED | `filter: blur(2px)` after transition settle, back to `none` on switching; checkmark visible and unblurred. |
| Direct favicon route | VERIFIED FIXED | `GET /favicon.ico` HTTP 200, `image/x-icon`, 509 bytes, ICO magic. |
| Raw i18n keys | VERIFIED FIXED | Zero raw keys in Rounds 7, 8 and 10 inspected pages. |
| Rate-limit hygiene | VERIFIED FIXED | `429` count `0`; `RATE_LIMIT_RESTORED: YES`; override only while `APP_ENV=development` (Rounds 7, 8, 10). |
| Round 8 `AUTH-UX-1` error scoping | VERIFIED FIXED | Invalid Sign In error only on Sign In; absent on Step 1, notice, Step 2, reopened Sign In, Forgot Password, Desktop and Mobile. |
| Round 8 `AUTH-UX-2` input focus | VERIFIED FIXED | Real click + per-character typing kept focus and values isolated; unique DOM IDs. |
| Round 8 `AUTH-UX-3` Step 2 heading | VERIFIED FIXED | Exactly one visible “Step 2 of 2” and “Step 1 of 2” across both account types and viewports. |
| Round 9 `FIX-R9-F1` upload buttons | VERIFIED FIXED | Semantic `<button>`, upload icon, `rgb(45, 174, 235)` background, 48 px, 6.46:1 contrast; file chooser opens. |
| Round 9 `FIX-R9-F1` candidate Edit buttons | VERIFIED FIXED | Surface `<button>`, `rgb(240, 245, 248)` background, carbon text, 1 px border, visible “Edit” label + icon. |
| Round 9 `FIX-R9-F1` Add Candidate category | VERIFIED FIXED | `Category: Chairperson` is `<strong>`, `font-weight: 900`, `18px` vs `16px` body. |
| Round 9 `FIX-R9-F1` verification-sent controls | VERIFIED FIXED | Resend `<button>`, Back to sign in `<a>`, both 48 px, fully visible on Mobile. |
| Round 9 `FIX-R9-F1` app-wide controls | VERIFIED FIXED | Zero fake clickable controls on `/host` and Station Detail. |
| Round 9 `FIX-R9-F2` amber → red | VERIFIED FIXED | Amber hint then red `rgb(214, 38, 0)` after submit, `role="alert"`, hints suppressed. |
| Round 9 `FIX-R9-F2` `OBS-8-1` | **VERIFIED FIXED (historical)** | Zero red field errors on Step 2 arrival for both account types and viewports. Not open. |
| Round 10 `FIX-R10-F1` Excel `Email` header | VERIFIED FIXED | `2 valid, 1 invalid, 0 duplicates`; formula `SUM(1,1)`; invalid email translated; import HTTP 200, stored 2. |
| Round 10 `FIX-R10-F1` Excel hyperlink | VERIFIED FIXED | `Email Address` header + ExcelJS `{ text, hyperlink: "mailto:…" }` extracts `hyper@example.test`; no `[object Object]`; formula cell coerces; import HTTP 200; persists after reload. |
| Round 10 `FIX-R10-F1` missing headers | VERIFIED FIXED | Visible banner `Could not find required columns: First Name, Last Name, Email (or Email Address).` instead of a silent empty preview. |
| Round 10 `FIX-R10-F1` BOM CSV | VERIFIED FIXED | UTF-8 BOM CSV previews `1 valid, 0 invalid, 0 duplicates`. |
| Round 10 `FIX-R10-F1` Step 3 saved members | VERIFIED FIXED | Manual add HTTP 201; confirmation and saved member visible inside Step 3; persists in `GET /roster`; CSV export safe. |
| Round 10 `FIX-R10-F1` `<Suspense>`/URL-data | VERIFIED FIXED | 0 `instant-shell-url-data` or `params/searchParams outside <Suspense>` errors or warnings on all 5 host routes. |
| Round 9 manual roster member | VERIFIED FIXED | HTTP 201; persisted across reload; duplicate HTTP 409 translated; present in CSV export. |
| Round 9 Excel `.xlsx` upload | **VERIFIED FIXED in Round 10** | Round 9 was PARTIAL (`Email` header unmapped). Round 10 passes `Email` header, `Email Address` header, hyperlink and formula cells, missing-header banner, BOM CSV; `.xls` remains unsupported by design. |

## Open code defects and follow-ups

**R10-OBS-1 (new, needs owner decision): public not-found route status and console error**

- `/s/does-not-exist-123` renders the correct not-found UI (`Page not found` / `The page you requested could not be found.`) but returns **HTTP `200`** in dev instead of `404`, and logs one console error: `Route "/s/[publicId]": Next.js encountered the unstable value Date.now() while prerendering` (attributed to `PublicStationLayout` at `layout.tsx:45`).
- Reproduced with direct Chromium probes on Desktop/Mobile viewports. The likely cause is removing `export const instant = false` and wrapping the layout content in `<Suspense>`: the `200` shell is streamed before `notFound()` resolves.
- This is **not** the `FIX-R10-F1` URL-data/Suspense error (that count is `0`). No frontend application code was modified by the audit; the owner should decide whether to restore an explicit `404` path.

No other open code defects or regressions are known. `OBS-8-1` is **historical and VERIFIED FIXED in Round 9**, not an open follow-up.

## Pre-deploy owner items

| Area | Required follow-up |
|---|---|
| Production proxy | Configure `API_PROXY_SECRET` for production. |
| Runtime parity | Verify Node 22 parity before CI/deploy. |
| Optional dev-DB cleanup | Delete the 2 synthetic Round 9 test hosts and their 2 stations (plus dependent roster rows) when no longer needed. Their generated passwords were never saved. This requires explicit owner approval; nothing was deleted by the audit. |

## Round 10 results

Environment: `APP_ENV=development`, `ENABLE_EMAIL_VERIFICATION=true`, `PASSWORD_HASH_ITERATIONS <= PASSWORD_HASH_MAX_ITERATIONS` consistent (`true`). Fresh `DRAFT` Restricted station; visible Chromium on Desktop `1280x800` and Mobile `390x844`; real signup and real inbox verification (no DB inserts).

| Check | Result |
|---|---|
| Direct / proxied health | HTTP `200` / HTTP `200` |
| Test A — `Email` header `.xlsx` | PASS — `2 valid, 1 invalid, 0 duplicates`; `SUM(1,1)`; translated invalid email; import HTTP `200`, stored `2` |
| Test B — `Email Address` + `mailto:` hyperlink + formula | PASS — `2 valid, 0 invalid, 0 duplicates`; `hyper@example.test`; no `[object Object]`; import HTTP `200`, stored `2`; persists after reload |
| Test C — missing headers / BOM CSV / `.xls` | PASS — visible translated banner; BOM `1 valid`; `.xls` rejected with `Choose a CSV or XLSX roster file.` |
| Test D — Step 3 manual add | PASS — HTTP `201`; `Added manual-r10@example.test to the roster.`; visible inside Step 3; persists |
| Persistence after reload | PASS — `GET /roster` HTTP `200`, total `5`, UI and API agree |
| CSV export | HTTP `200`; 0 dangerous-prefix cells; 0 token-like cells |
| Test E — host routes | PASS — `/host`, `/host/stations/new`, `/host/stations/[id]`, `…/roster`, `…/analytics` all HTTP `200`; 0 URL-data/Suspense errors |
| Test E — `/s/does-not-exist-123` | **FAIL on expected status** — HTTP `200` (expected `404`); 1 `Date.now()` prerender console error; not-found UI renders |
| Page errors / Suspense warnings / raw i18n keys | `0` / `0` / `0` |
| `429` count | `0` |
| Rate-limit restoration | `RATE_LIMIT_RESTORED: YES` (SHA-256 identical before/after) |
| Cleanup | Ports `8787` and `3000` not listening; `backend/.env.local` byte-for-byte restored |

Round 10 screenshots: [Excel `Email` header preview, Desktop](./screenshots/17-excel-email-header-preview-desktop.png), [Missing-header error banner, Desktop](./screenshots/17-excel-missing-headers-error-desktop.png), [Step 3 saved members, Desktop](./screenshots/17-step3-saved-members-desktop.png), [Step 3 saved members, Mobile](./screenshots/17-step3-saved-members-mobile.png). Details: [Round 10 closure](./17-round10-closure.md).

## Round 9 results

| Check | Result |
|---|---|
| Upload buttons (logo, candidate) | PASS — semantic `<button>`, upload icon, 48 px, contrast 6.46:1 |
| Candidate Edit buttons | PASS — surface button, 1 px border, “Edit” + icon |
| Add Candidate category | PASS — `<strong>` “Category: Chairperson”, weight `900`, `18px` |
| Verification-sent buttons/links | PASS — Resend `<button>`, Back to sign in `<a>`, no Mobile clipping |
| App-wide clickable controls | PASS — 0 fake controls |
| Amber → Red Sign In | PASS — amber hint; red `rgb(214, 38, 0)` after submit |
| `OBS-8-1` | PASS in Round 9; historical and VERIFIED FIXED |
| Manual member add | PASS — HTTP `201`, persisted, duplicate HTTP `409` translated |
| Excel `.xlsx` upload | PARTIAL in Round 9 (`Email` header unmapped) → **PASS in Round 10** |
| Persistence / CSV export | PASS |
| Suspense/URL-data console | 1 Next.js URL-data error on `/host/stations/[id]` in Round 9 → **0 in Round 10** |
| Rate-limit `429` / restoration | `0` / `RATE_LIMIT_RESTORED: YES` |
| Cleanup | Ports closed; `.env.local` restored |

Round 9 screenshots: [Amber Sign In](./screenshots/16-signin-amber-desktop.png), [Red Sign In error](./screenshots/16-signin-red-error-desktop.png), [Step 2 clean arrival](./screenshots/16-signup-step2-clean-desktop.png), [Verify pending Desktop](./screenshots/16-verify-pending-desktop.png), [Verify pending Mobile](./screenshots/16-verify-pending-mobile.png), [Logo upload button](./screenshots/16-logo-upload-button-desktop.png), [Add Candidate Desktop](./screenshots/16-add-candidate-modal-desktop.png), [Add Candidate Mobile](./screenshots/16-add-candidate-modal-mobile.png), [Candidate Edit button](./screenshots/16-candidate-edit-button-desktop.png), [Roster Desktop](./screenshots/16-roster-manual-and-excel-desktop.png), [Roster Mobile](./screenshots/16-roster-manual-and-excel-mobile.png), [Excel error state](./screenshots/16-excel-upload-error-desktop.png). Details: [Round 9 report](./16-round9-polish-and-roster-check.md).

## Round 8 results

| Check | Result |
|---|---|
| `AUTH-UX-1` error scoping — Desktop / Mobile | PASS — error only on Sign In; cleared everywhere else |
| `AUTH-UX-2` Email focus isolation | PASS — 26/26 and 9/9 characters stayed in their inputs; unique DOM IDs |
| `AUTH-UX-3` heading counts | PASS — one visible “Step 2 of 2” and “Step 1 of 2” |
| `/?auth=signin` deep link | PASS — dialog opens directly |
| Direct / proxied health | HTTP `200` / HTTP `200` |
| `ENABLE_EMAIL_VERIFICATION` | `false` at the time (no signup submitted) |
| `429` count / restoration | `0` / `RATE_LIMIT_RESTORED: YES` |
| Regression spot check | 4 intentional `401`s only; page errors `0`; Suspense warnings `0`; raw i18n `0`; mobile overflow `false` |
| Observation `OBS-8-1` | Historical: Step 2 arrival showed field validation early; **VERIFIED FIXED in Round 9** |

Round 8 screenshots: [Sign In error, Desktop](./screenshots/15-auth-signin-error-desktop.png), [Step 1 no leaked error, Desktop](./screenshots/15-auth-signup-step1-no-error-desktop.png), [Step 2, Desktop](./screenshots/15-auth-signup-step2-desktop.png), [Step 2, Mobile](./screenshots/15-auth-signup-step2-mobile.png), [Email typing, Desktop](./screenshots/15-auth-email-typing-desktop.png). Details: [Round 8 closure](./15-round8-auth-modal-closure.md).

## Round 7 results

| Check | Result |
|---|---|
| Direct and proxied health | HTTP 200 / HTTP 200 |
| Group logo / Candidate A upload | Sign HTTP 200 (`overwrite` boolean); Cloudinary HTTP 200; delivery HTTP 200 |
| Delivery probes (`t_ballot_card_thumb`, `t_ballot_card_placeholder`) | HTTP 200, zero `x-cld-error`, `naturalWidth` 320/320/400 |
| All observed `res.cloudinary.com` responses | 8/8 HTTP 200, zero `x-cld-error`, zero request failures |
| Ballot Candidate A image (Desktop / Mobile) | `complete=true`, `naturalWidth=213` / `162`, zero broken images |
| Selection checkmark and effective blur | `0px` → `2px` selected → `0px` after switching |
| Direct `/favicon.ico` | HTTP 200, `image/x-icon`, 509 bytes |
| `/s/does-not-exist-123` | HTTP 404 at the time (Round 10 now observes HTTP 200 in dev — see follow-up) |
| Automatic favicon 404 / duplicate MSW / params warnings | 0 / 0 / 0 |
| Raw i18n keys / `429` / restoration | 0 / 0 / `RATE_LIMIT_RESTORED: YES` |
| Development ports 8787/3000 | Stopped and verified not listening |

## Round 6 results (historical)

| Check | Result |
|---|---|
| Back to Sign In deep links | PASS on Desktop and Mobile |
| Signed-upload contract | Sign HTTP 200 (`overwrite` boolean) for both uploads; Cloudinary HTTP 200 |
| Cloudinary image delivery | BLOCKED in Round 6 (HTTP 401); fixed and re-verified in Round 7 |
| Ballot photo rendering / effective blur | BLOCKED in Round 6; fixed and verified in Round 7 |
| Direct `/favicon.ico` | HTTP 404 in Round 6; fixed and verified in Round 7 |

## Screenshots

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

Detailed evidence: [Round 10 closure](./17-round10-closure.md), [Round 9 report](./16-round9-polish-and-roster-check.md), [Round 8 closure](./15-round8-auth-modal-closure.md), [Round 7 closure](./14-round7-closure.md), [Round 6 closure](./13-round6-closure.md), [Round 5 closure](./12-round5-closure.md), and [Station Detail & Analytics](./05-station-and-analytics-report.md).
