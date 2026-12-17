# Master UI Audit Report

## Overall verdict: NEEDS FIXES

Core host, voter, analytics, and roster flows are largely working. One open code defect remains: formula-injection text (`=SUM(1,1)`) is still visible in Restricted Roster CSV validation and needs a safe sanitization/export fix. Cloudinary live upload is externally blocked pending console/preset setup. P1-4 styling is implemented but still requires a real verified 0-station host for final browser assertion.

## Page-by-page matrix

| Route / screen | Desktop | Mobile | Round 3 result |
|---|---|---|---|
| `/dev/components` | PASS | PASS | Snackbar, ShareLink, and filter chips verified fixed. |
| `/host` | PASS* | PASS* | P1-4 implementation verified by code/unit evidence; browser verification skipped because no email base was provided. |
| `/host/stations/new` | PASS | PASS | Restricted and Open wizard flows, roster validation, dispatch, and multi-category setup exercised. |
| `/host/stations/:id` | PASS | PASS | Station Detail rendered correctly at both viewports. |
| `/host/stations/:id/roster` DRAFT | PASS | PASS | CSV validation, individual-member UI, search/filter controls, edit/delete, and dispatch evidence captured. Formula prefix remains visible. |
| `/host/stations/:id/roster` OPEN | PASS | PASS | OPEN badge and lock explanation shown; management controls unavailable; direct write returned HTTP 403. |
| `/host/stations/:id/analytics` Open | PASS | PASS | Live Connected, KPIs, countdown, leaderboards, audit, and export rendered; unexpected-error state absent. |
| `/host/stations/:id/analytics` Restricted | PASS | PASS | Turnout gauge, invitation progress, ballots, leaderboards, audit, and export rendered. |
| `/s/:publicId/ballot` Open | PASS | PASS | Multi-category submit gate and two-category submission verified. |
| `/s/:publicId/results` | PASS | PASS | Standalone immediate-results route rendered at both viewports. |
| `/s/does-not-exist-123` | PASS | PASS | HTTP 404 with clean not-found UI. |
| `/s/:publicId`, `/ballot`, `/vote`, `/success` | PASS | PASS | Zero params/searchParams Suspense warnings in the spot-check scope. |

## Verified fixed

| ID | Area | Evidence |
|---|---|---|
| P0-1 | Invitation status contract | `queuePending` boolean contract and configured capacity verified. |
| P1-1 | Component Snackbar | No initial snackbar and one snackbar after trigger. |
| P1-2 | ShareLink clipping | Text sizing verified at Desktop and Mobile. |
| P1-3 | Filter chip state | `aria-pressed` toggles cleanly. |
| P1-5 | Public not-found status | HTTP 404 confirmed. |
| P1-6 | Suspense URL warnings | Public/wizard routes have no params/searchParams warnings in the spot check. |
| P1-7 | Favicon/MSW | Zero `/favicon.ico` 404s and zero duplicate MSW warnings. |
| P2-1 | Roster i18n | Invalid-email validation uses translated text, not raw keys. |
| Live Analytics Open/Restricted | Snapshot contract | No unexpected-error screen; snapshot/audit/export endpoints returned 200. |
| Multi-category ballot | Submit gate | Disabled after one category, enabled after two, submission succeeded. |
| Standalone immediate results | Public results | Desktop/Mobile route verified. |
| Restricted Roster OPEN | Lock state | HTTP 403 with `errors.roster.locked`; controls and lock explanation verified. |

## Open code defects

| ID | Area | Status | Required fix |
|---|---|---|---|
| Roster formula sanitization | `/host/stations/:id/roster` DRAFT | REMAINING | Strip formula-prefix characters such as `=`, `+`, `-`, and `@` from formula-injection text before displaying/exporting CSV rows. Add a visible/export regression test. |

## External / owner setup pending

| Area | Status | Evidence |
|---|---|---|
| P1-4 fresh 0-station host | SKIPPED | No real email base was provided. Existing implementation uses `material-symbols-outlined`, `4.5rem`, Alabaster, and `0.6` opacity. |
| Cloudinary signed presets | BLOCKED | Sign endpoint returned HTTP 200. Candidate upload then showed "The image could not be uploaded. Try again." Verify `candidate_photo_signed` and `host_branding_signed` in the Cloudinary console. |
| `API_PROXY_SECRET` in production | OWNER SETUP | Local Next.js reports that the proxy secret is absent and omits the proxy header; no production secret was printed. |
| Node 22 CI/deploy parity | OWNER SETUP | Audit should be rerun under the repository's expected Node 22 runtime before deployment. |

## Regression spot checks

- `/s/does-not-exist-123`: HTTP 404
- `/favicon.ico`: 0 404s
- Duplicate MSW initialization warnings: 0
- Raw i18n keys: 0
- Public params/searchParams outside Suspense warnings: 0 in the spot-check scope
- Roster direct write: HTTP 403 and `errors.roster.locked`

## Screenshots

- [Restricted Roster DRAFT Desktop](./screenshots/10-restricted-roster-draft-desktop.png)
- [Restricted Roster DRAFT Mobile](./screenshots/10-restricted-roster-draft-mobile.png)
- [Restricted Roster OPEN Desktop](./screenshots/10-restricted-roster-locked-desktop.png)
- [Restricted Roster OPEN Mobile](./screenshots/10-restricted-roster-locked-mobile.png)
- [Live Analytics Open Desktop](./screenshots/09-analytics-open-desktop.png)
- [Live Analytics Open Mobile](./screenshots/09-analytics-open-mobile.png)
- [Live Analytics Restricted Desktop](./screenshots/09-analytics-restricted-desktop.png)
- [Live Analytics Restricted Mobile](./screenshots/09-analytics-restricted-mobile.png)
- [Cloudinary upload failure](./screenshots/10-cloudinary-upload-desktop.png)

Full Round 3 evidence: [10-round3-verification.md](./10-round3-verification.md).
