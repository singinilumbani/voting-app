# Master UI Audit Report

## Overall verdict: NEEDS FIXES

The UI is functionally strong across host, voter, analytics, and roster flows. Round 4 verified formula-prefix sanitization and roster locking. Remaining work is: P1-4 final browser verification after a successful real email verification, one roster pagination contract mismatch, and Cloudinary live upload setup/evidence.

## Page-by-page matrix

| Route / screen | Desktop | Mobile | Result |
|---|---|---|---|
| `/dev/components` | PASS | PASS | Snackbar, ShareLink, and filter chips verified. |
| `/host` | NOT VERIFIED | NOT VERIFIED | P1-4 waits for a successful real verification link. |
| `/host/stations/new` | PASS | PASS | Restricted/Open wizard and roster validation verified. |
| `/host/stations/:id` | PASS | PASS | Station detail rendered cleanly. |
| `/host/stations/:id/roster` DRAFT | PASS | PASS | Formula sanitization, invalid reasons, search/filter, edit/delete, export, and dispatch verified. |
| `/host/stations/:id/roster` OPEN | PASS | PASS | OPEN and lock explanation shown; direct write returned 403. |
| `/host/stations/:id/analytics` Open | PASS | PASS | Live Connected, ballots, countdown, leaderboards, audit, and export. |
| `/host/stations/:id/analytics` Restricted | PASS | PASS | Turnout gauge, invitations, ballots, leaderboards, audit, and export. |
| `/s/:publicId/ballot` Open | PASS | PASS | Multi-category submit gate and submission verified. |
| `/s/:publicId/results` | PASS | PASS | Immediate results route verified. |
| `/s/:publicId/vote` Restricted | PASS | PASS | Two dummy tokens produced identical generic invalid-credentials copy. |
| `/s/does-not-exist-123` | PASS | PASS | HTTP 404. |

## Verified fixed

| ID | Area | Evidence |
|---|---|---|
| P0-1 | Invitation status contract | Boolean `queuePending` and configured capacity verified. |
| P1-1 | Snackbar lifecycle | Hidden initially; one snackbar appears after trigger. |
| P1-2 | ShareLink layout | No clipping at Desktop/Mobile. |
| P1-3 | Filter chips | `aria-pressed` toggles cleanly. |
| P1-5 | Not-found route | HTTP 404 and clean UI. |
| P1-6 | Suspense URL warnings | No params/searchParams outside Suspense warnings in spot-check scope. |
| P1-7 | Favicon/MSW | Zero `/favicon.ico` 404s and zero duplicate MSW warnings. |
| P2-1 | Roster i18n | Invalid-email and missing-name reasons rendered translated. |
| Formula sanitization | Roster CSV | Leading formula characters stripped from preview and export. |
| Restricted Roster OPEN lock | Roster write | HTTP 403, `errors.roster.locked`. |
| Wrong-token generic error | Restricted sign-in | Both attempts returned HTTP 401 and identical generic copy/key. |
| Live Analytics | Open/Restricted | Unexpected-error screen absent; snapshot/audit/export verified. |
| Multi-category ballot/results | Open voting | Submit gate and immediate results verified. |

## Open code defects

| ID | Area | Status | Required fix |
|---|---|---|---|
| Roster pagination contract | `GET /api/v1/host/stations/:id/roster` | REMAINING | Reconcile backend `members/counts` response with frontend `total/page/pageSize` schema, or update the frontend schema and UI to the documented backend shape. |

## External / owner setup pending

| Area | Status | Evidence |
|---|---|---|
| P1-4 | NOT VERIFIED | The verification link expired and redirected to `/verification-link-expired`; the account's verified state was not confirmed. Retry only after a successful real verification link. |
| Cloudinary live upload | BLOCKED | Sign endpoint returned HTTP `200`; the browser candidate upload showed a generic failure dialog. No live Cloudinary `error.message` was observed. Verify console presets/settings and rerun both logo/candidate uploads. |
| `API_PROXY_SECRET` production | OWNER SETUP | Local proxy omits the secret header. |
| Node 22 CI/deploy parity | OWNER SETUP | Re-run parity before deploy. |

## Regression

- `/s/does-not-exist-123`: HTTP 404
- `/favicon.ico`: 0 404s
- Duplicate MSW warnings: 0
- Raw i18n keys: 0
- Rate-limit `429`: 0 during Round 4 successful checks
- Roster export: HTTP 200
- Export formula prefixes: 0

## Screenshots

- [P1-4 verification-pending](./screenshots/11-p14-verification-pending.png)
- [Formula DRAFT Desktop](./screenshots/04-restricted-roster-csv-validation-desktop.png)
- [Formula DRAFT Mobile](./screenshots/04-restricted-roster-csv-validation-mobile.png)
- [Wrong-token Desktop](./screenshots/11-restricted-generic-error-desktop.png)
- [Cloudinary error Desktop](./screenshots/11-cloudinary-error-desktop.png)
- [Restricted Roster OPEN Desktop](./screenshots/10-restricted-roster-locked-desktop.png)
- [Restricted Roster OPEN Mobile](./screenshots/10-restricted-roster-locked-mobile.png)

Full closure evidence: [11-round4-closure.md](./11-round4-closure.md).
