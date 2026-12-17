# Master UI Audit Report

## Overall verdict: NEEDS FIXES

The audited UI flows are ready across authentication, dashboard, station setup, roster, analytics, public ballot, and public results. One code defect remains: the Cloudinary signed-upload response sends `overwrite` as a number while the frontend Zod schema requires a boolean. P1-4 and roster pagination are now verified fixed.

## Page-by-page matrix

| Route / screen | Desktop | Mobile | Result |
|---|---|---|---|
| `/dev/components` | PASS | PASS | Snackbar, ShareLink, and filter chips verified. |
| `/host` 0-station | PASS | PASS | Verified P14 host; Alabaster outlined icon `72px`, opacity `0.6`, FAB hidden. |
| `/host/stations/new` | PASS | PASS | Restricted/Open setup, formula roster, and upload signing exercised. |
| `/host/stations/:id/roster` DRAFT | PASS | PASS | Sanitized formula preview, translated validation, import/export, and search/filter verified. |
| `/host/stations/:id/roster` OPEN | PASS | PASS | Lock explanation shown; direct write returned 403. |
| `/host/stations/:id/analytics` Open | PASS | PASS | Live Connected, ballots, countdown, leaderboards, audit, and export. |
| `/host/stations/:id/analytics` Restricted | PASS | PASS | Turnout, invitations, ballots, leaderboards, audit, and export. |
| `/s/:publicId/ballot` Open | PASS | PASS | Multi-category submit gate and submission verified. |
| `/s/:publicId/results` | PASS | PASS | Immediate results rendered. |
| `/s/:publicId/vote` Restricted | PASS | PASS | Wrong-token attempts returned HTTP 401 and generic translated copy. |
| `/s/does-not-exist-123` | PASS | PASS | HTTP 404. |

## Verified fixed

| ID | Area | Evidence |
|---|---|---|
| P0-1 | Invitation status contract | Boolean `queuePending` and configured capacity verified. |
| P1-1 | Snackbar lifecycle | Hidden initially and once after trigger. |
| P1-2 | ShareLink layout | No clipping Desktop/Mobile. |
| P1-3 | Filter chips | `aria-pressed` toggles cleanly. |
| P1-4 | Zero-station dashboard | Real successful verification; backend verified and station count 0; icon/FAB assertions pass. |
| P1-5 | Not-found status | HTTP 404. |
| P1-6 | Suspense warnings | No params/searchParams outside Suspense in spot-check scope. |
| P1-7 | Favicon/MSW | Zero favicon 404s and duplicate MSW warnings. |
| P2-1 | Roster i18n | Invalid/missing-row reasons translated. |
| Formula sanitization | Roster CSV | Formula prefixes stripped; export contains zero formula-prefixed cells. |
| Roster pagination | `/roster` | HTTP 200 with `members/counts/total/page/pageSize`; zero Zod issues. |
| Restricted roster OPEN lock | Roster write | HTTP 403 with `errors.roster.locked`. |
| Live Analytics | Open/Restricted | Live states and 200 snapshot/audit/export coverage. |
| Multi-category ballot/results | Public voting | Submit gate, submission, and immediate results verified. |

## Open code defects

| ID | Area | Status | Required fix |
|---|---|---|---|
| R4-CLOUDINARY-CONTRACT | Cloudinary signed upload | OPEN | Return `overwrite` as boolean in the signed-upload backend response or update the contract consistently; current live response sends `number`, while `uploadSignatureSchema` requires boolean. |

## External / owner setup pending

| Area | Status | Evidence |
|---|---|---|
| Cloudinary console presets | OWNER SETUP / VERIFY AFTER FIX | Both signed-upload calls returned HTTP 200, but no Cloudinary request was sent after frontend Zod rejection. Verify presets and delivery settings after the contract fix. |
| `API_PROXY_SECRET` production | OWNER SETUP | Local proxy omits the secret header. |
| Node 22 parity | OWNER SETUP | Re-run before CI/deploy. |

## Regression summary

- Not-found route: HTTP 404
- `/favicon.ico`: 0 404s
- Duplicate MSW warnings: 0
- Raw i18n keys: 0
- Wrong-token requests: HTTP 401 with identical generic key
- Roster export: HTTP 200
- Roster formula prefixes: 0
- Rate-limit `429`: 0

## Screenshots

- [P1-4 Desktop](./screenshots/12-host-empty-desktop.png)
- [P1-4 Mobile](./screenshots/12-host-empty-mobile.png)
- [Roster pagination Desktop](./screenshots/12-roster-pagination-desktop.png)
- [Roster pagination Mobile](./screenshots/12-roster-pagination-mobile.png)
- [Cloudinary error Desktop](./screenshots/12-cloudinary-error-desktop.png)
- [Restricted generic error](./screenshots/11-restricted-generic-error-desktop.png)

Full Round 5 evidence: [12-round5-closure.md](./12-round5-closure.md).
