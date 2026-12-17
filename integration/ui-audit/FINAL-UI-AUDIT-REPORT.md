# Master UI Audit Report

## Overall verdict: BLOCKED - NOT READY FOR INTEGRATION TESTING

Previously verified UI flows remain supported by prior-round evidence. Round 6 confirmed the Sign In deep link and fixed signed-upload contract, but ballot image delivery is still blocked. A code URL-format issue and an unresolved Cloudinary transformation policy both require follow-up. The direct `/favicon.ico` check also returned 404.

## Verified fixed

| ID / area | Latest status | Evidence |
|---|---|---|
| P0-1 invitation status | VERIFIED FIXED | Boolean `queuePending` and configured daily capacity were verified in prior audit evidence. |
| P1-1 Snackbar | VERIFIED FIXED | Initially hidden; one Snackbar after trigger. |
| P1-2 ShareLink | VERIFIED FIXED | No clipping on Desktop or Mobile. |
| P1-3 filter chip | VERIFIED FIXED | `aria-pressed` changes cleanly. |
| P1-4 zero-station host | VERIFIED FIXED | Real Round 5 verification; zero stations and expected icon styles/FAB state. |
| P1-5 not-found route | VERIFIED FIXED | `/s/does-not-exist-123` returned HTTP 404 in Round 6. |
| P1-6 Suspense warnings | VERIFIED FIXED | Zero `params`/`searchParams` outside-Suspense warnings in Round 6. |
| P1-7 automatic favicon/MSW warnings | PARTIAL | Zero automatic favicon 404s and duplicate MSW warnings during visited pages; direct `/favicon.ico` returned 404. |
| P2-1 roster i18n | VERIFIED FIXED | Translated validation messages; no raw roster keys in prior evidence. |
| Roster formula sanitization | VERIFIED FIXED | Formula prefixes stripped in preview/export. |
| Roster pagination | VERIFIED FIXED | HTTP 200 with `members`, `counts`, `total`, `page`, `pageSize`; no pagination Zod issues. |
| Restricted roster lock | VERIFIED FIXED | OPEN roster writes rejected with HTTP 403 and `errors.roster.locked`. |
| Live analytics | VERIFIED FIXED | Open and Restricted live analytics, audit, and export checks passed in earlier rounds. |
| Multi-category ballot/results | VERIFIED FIXED | Prior ballot submission and immediate-results checks passed. |
| Round 6 Back to Sign In | VERIFIED FIXED | Both `/verify-email-verified` and `/reset-success` opened the Sign In dialog on Desktop and Mobile. |
| Cloudinary signed-upload contract | VERIFIED FIXED | Both `/uploads/sign` responses were HTTP 200 and `typeof overwrite` was `boolean`. |

## Open code defects and regressions

| Area | Finding | Evidence |
|---|---|---|
| Cloudinary image URL format | The delivery helper emits bare transformation labels. Cloudinary named transformation URLs use the `t_<name>` form; current bare URLs returned HTTP 401 with `x-cld-error: Transformation / is not allowed`. Correct the URL format, then re-run delivery checks. | [cloudinary-image.ts](../../frontend/src/lib/cloudinary-image.ts); [Cloudinary named transformations](https://cloudinary.com/documentation/named_transformations) |
| Direct favicon route | Direct GET `/favicon.ico` returned HTTP 404. No automatic favicon 404 was observed during visited pages. | Round 6 direct request |

## External / owner setup pending

| Area | Required follow-up |
|---|---|
| Cloudinary delivery policy | The group-logo and candidate-photo uploads each returned HTTP 200, but image delivery returned HTTP 401. The `t_ballot_card_thumb` and `t_ballot_card_placeholder` variants were also rejected (`Transformation t_ballot_card_thumb/ is not allowed` and `Transformation t_ballot_card_placeholder/ is not allowed`). After the URL-format correction, configure/allow the required named transformations and confirm public delivery. Keep Strict Transformations enabled if required by the deployment policy. |
| Production proxy | Configure `API_PROXY_SECRET` for production. |
| Runtime parity | Verify Node 22 parity before CI/deploy. |

## Round 6 results

| Check | Result |
|---|---|
| Direct and proxied health | HTTP 200 / HTTP 200 |
| Group logo upload | Sign HTTP 200 (`overwrite` boolean); Cloudinary HTTP 200 |
| Candidate photo upload | Sign HTTP 200 (`overwrite` boolean); Cloudinary HTTP 200 |
| Ballot image | `naturalWidth=0`; one broken image on Desktop and Mobile |
| Selection checkmark and Candidate B switching | Passed on Desktop and Mobile |
| Effective blur | Not verified; sampled style was `blur(0px)` with no visible image |
| Not-found route | HTTP 404 |
| Automatic favicon 404 count | 0 |
| Direct `/favicon.ico` | HTTP 404 |
| Duplicate MSW warnings | 0 |
| Raw i18n keys | 0 |
| Next.js params/searchParams warnings | 0 |
| Rate-limit `429` | 0 |
| Rate-limit restoration | `RATE_LIMIT_RESTORED: YES` |
| Development ports 8787/3000 | Stopped |

## Screenshots

- [P1-4 Desktop](./screenshots/12-host-empty-desktop.png)
- [P1-4 Mobile](./screenshots/12-host-empty-mobile.png)
- [Roster pagination Desktop](./screenshots/12-roster-pagination-desktop.png)
- [Roster pagination Mobile](./screenshots/12-roster-pagination-mobile.png)
- [Back to Sign In Desktop](./screenshots/13-back-to-signin-desktop.png)
- [Back to Sign In Mobile](./screenshots/13-back-to-signin-mobile.png)
- [Cloudinary uploads Desktop](./screenshots/13-cloudinary-upload-success-desktop.png)
- [Ballot photo Desktop](./screenshots/13-ballot-photo-blur-desktop.png)
- [Ballot photo Mobile](./screenshots/13-ballot-photo-blur-mobile.png)

Detailed evidence: [Round 6 closure](./13-round6-closure.md), [Round 5 closure](./12-round5-closure.md), and [Station Detail & Analytics](./05-station-and-analytics-report.md).
