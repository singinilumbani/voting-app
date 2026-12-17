# UI-4: Setup Wizard Audit

## Environment

| Check | Result |
|---|---|
| Backend health | HTTP 200 |
| Frontend | HTTP 200 |
| Host login | PASS (HTTP 200) |
| Email verification enabled | true |
| Brevo daily limit | 300 |
| Cloudinary credentials present | true |
| Browser | Visible Chromium (headless: false) |

## Flow results

| Check | Result | Notes |
|---|---|---|
| Restricted group/categories | PASS | Added 2, renamed and removed 1. |
| Restricted candidates/photo UI | PASS | Alice and Bob; uploader error test: false. |
| Draft reload/resume | PASS | Prompt true; resumed true; GET 200. |
| v4 Roster step | PASS | Group details → Categories → Candidates → Roster → Dispatch & Voting Window. |
| Individual real voter | PASS | HTTP 201; address not recorded. |
| CSV validation/import | PASS | 2 valid, 2 invalid, 0 duplicates; import HTTP 200. |
| Synthetic .test row cleanup | PASS | HTTP 204 before dispatch. |
| Daily capacity | VISUAL ISSUE | UI 294 / configured 300 emails/day. |
| Real invitation dispatch | PASS | HTTP 200; job statuses {"SENT":1}. |
| Restricted launched | PASS | OPEN; identifiers saved to state.json. |
| Open skips Roster/dispatch | PASS | roster=true, dispatch panel absent=true. |
| Open launched | PASS | OPEN; identifiers saved to state.json. |
| Populated dashboard and FAB | PASS | Cards D/M 18/18; FAB D/M true/true. |

## Screenshots

- Restricted group details: [desktop](./screenshots/04-restricted-group-details-desktop.png), [mobile](./screenshots/04-restricted-group-details-mobile.png)
- Restricted categories: [desktop](./screenshots/04-restricted-categories-ready-desktop.png), [mobile](./screenshots/04-restricted-categories-ready-mobile.png)
- Category delete confirmation: [desktop](./screenshots/04-restricted-category-delete-confirmation-desktop.png), [mobile](./screenshots/04-restricted-category-delete-confirmation-mobile.png)
- Candidate modal Alice: [desktop](./screenshots/04-restricted-candidate-modal-alice-desktop.png), [mobile](./screenshots/04-restricted-candidate-modal-alice-mobile.png)
- Candidate list: [desktop](./screenshots/04-restricted-candidates-ready-desktop.png), [mobile](./screenshots/04-restricted-candidates-ready-mobile.png)
- Draft resume: [desktop](./screenshots/04-restricted-draft-resume-prompt-desktop.png), [mobile](./screenshots/04-restricted-draft-resume-prompt-mobile.png)
- Roster CSV validation: [desktop](./screenshots/04-restricted-roster-csv-validation-desktop.png), [mobile](./screenshots/04-restricted-roster-csv-validation-mobile.png)
- Dispatch/voting window: [desktop](./screenshots/04-restricted-dispatch-and-voting-window-desktop.png), [mobile](./screenshots/04-restricted-dispatch-and-voting-window-mobile.png)
- Launch confirmation: [desktop](./screenshots/04-restricted-start-voting-confirmation-desktop.png), [mobile](./screenshots/04-restricted-start-voting-confirmation-mobile.png)
- Open flow stages: screenshots/04-open-*-desktop.png and screenshots/04-open-*-mobile.png
- Populated dashboard: [desktop](./screenshots/04-dashboard-populated-desktop.png), [mobile](./screenshots/04-dashboard-populated-mobile.png)

## Responsive component checks

| Component / stage | Viewport | Result | Observation | Screenshot |
|---|---|---|---|---|
| restricted / group-details | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-group-details-desktop.png) |
| restricted / group-details | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-group-details-mobile.png) |
| restricted / categories-empty | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-categories-empty-desktop.png) |
| restricted / categories-empty | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-categories-empty-mobile.png) |
| restricted / category-delete-confirmation | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-category-delete-confirmation-desktop.png) |
| restricted / category-delete-confirmation | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-category-delete-confirmation-mobile.png) |
| restricted / categories-ready | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-categories-ready-desktop.png) |
| restricted / categories-ready | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-categories-ready-mobile.png) |
| restricted / candidates-empty | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-candidates-empty-desktop.png) |
| restricted / candidates-empty | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-candidates-empty-mobile.png) |
| restricted / candidate-modal-alice | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-candidate-modal-alice-desktop.png) |
| restricted / candidate-modal-alice | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-candidate-modal-alice-mobile.png) |
| restricted / candidate-modal-bob | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-candidate-modal-bob-desktop.png) |
| restricted / candidate-modal-bob | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-candidate-modal-bob-mobile.png) |
| restricted / candidates-ready | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-candidates-ready-desktop.png) |
| restricted / candidates-ready | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-candidates-ready-mobile.png) |
| restricted / draft-resume-prompt | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-draft-resume-prompt-desktop.png) |
| restricted / draft-resume-prompt | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-draft-resume-prompt-mobile.png) |
| restricted / draft-resumed | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-draft-resumed-desktop.png) |
| restricted / draft-resumed | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-draft-resumed-mobile.png) |
| restricted / roster-empty | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-roster-empty-desktop.png) |
| restricted / roster-empty | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-roster-empty-mobile.png) |
| restricted / roster-member-added | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-roster-member-added-desktop.png) |
| restricted / roster-member-added | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-roster-member-added-mobile.png) |
| restricted / roster-csv-validation | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-roster-csv-validation-desktop.png) |
| restricted / roster-csv-validation | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-roster-csv-validation-mobile.png) |
| restricted / roster-import-results | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-roster-import-results-desktop.png) |
| restricted / roster-import-results | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-roster-import-results-mobile.png) |
| restricted / dispatch-and-voting-window | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-dispatch-and-voting-window-desktop.png) |
| restricted / dispatch-and-voting-window | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-dispatch-and-voting-window-mobile.png) |
| restricted / dispatch-confirmation | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-dispatch-confirmation-desktop.png) |
| restricted / dispatch-confirmation | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-dispatch-confirmation-mobile.png) |
| restricted / dispatch-queued | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-dispatch-queued-desktop.png) |
| restricted / dispatch-queued | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-dispatch-queued-mobile.png) |
| restricted / voting-window-max-duration | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-voting-window-max-duration-desktop.png) |
| restricted / voting-window-max-duration | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-voting-window-max-duration-mobile.png) |
| restricted / start-voting-confirmation | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-start-voting-confirmation-desktop.png) |
| restricted / start-voting-confirmation | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-start-voting-confirmation-mobile.png) |
| restricted / launch-success | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-launch-success-desktop.png) |
| restricted / launch-success | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-restricted-launch-success-mobile.png) |
| open / group-details | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-open-group-details-desktop.png) |
| open / group-details | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-open-group-details-mobile.png) |
| open / categories-empty | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-open-categories-empty-desktop.png) |
| open / categories-empty | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-open-categories-empty-mobile.png) |
| open / categories-ready | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-open-categories-ready-desktop.png) |
| open / categories-ready | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-open-categories-ready-mobile.png) |
| open / candidates-empty | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-open-candidates-empty-desktop.png) |
| open / candidates-empty | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-open-candidates-empty-mobile.png) |
| open / candidate-modal-alice | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-open-candidate-modal-alice-desktop.png) |
| open / candidate-modal-alice | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-open-candidate-modal-alice-mobile.png) |
| open / candidate-modal-bob | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-open-candidate-modal-bob-desktop.png) |
| open / candidate-modal-bob | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-open-candidate-modal-bob-mobile.png) |
| open / candidates-ready | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-open-candidates-ready-desktop.png) |
| open / candidates-ready | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-open-candidates-ready-mobile.png) |
| open / voting-window | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-open-voting-window-desktop.png) |
| open / voting-window | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-open-voting-window-mobile.png) |
| open / start-voting-confirmation | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-open-start-voting-confirmation-desktop.png) |
| open / start-voting-confirmation | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-open-start-voting-confirmation-mobile.png) |
| open / launch-success | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-open-launch-success-desktop.png) |
| open / launch-success | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/04-open-launch-success-mobile.png) |
| dashboard / populated | desktop | PASS | overflow=false; broken images=0; Commissioner=undefined; raw keys=none | [screenshot](./screenshots/04-dashboard-populated-desktop.png) |
| dashboard / populated | mobile | PASS | overflow=false; broken images=0; Commissioner=undefined; raw keys=none | [screenshot](./screenshots/04-dashboard-populated-mobile.png) |

## Runtime and network findings

- Console warnings/errors: 0
- Uncaught exceptions: 0
- Failed requests: 9
  - GET /api/v1/host/stations/:id/analytics/snapshot: net::ERR_ABORTED
  - GET /api/v1/host/stations/:id/analytics/snapshot: net::ERR_ABORTED
  - GET /api/v1/host/stations/:id/analytics/snapshot: net::ERR_ABORTED
  - GET /api/v1/host/stations/:id/analytics/snapshot: net::ERR_ABORTED
  - GET /api/v1/host/stations/:id/analytics/snapshot: net::ERR_ABORTED
  - GET /api/v1/host/stations/:id/analytics/snapshot: net::ERR_ABORTED
  - GET /api/v1/host/stations/:id/analytics/snapshot: net::ERR_ABORTED
  - GET /api/v1/host/stations/:id/analytics/snapshot: net::ERR_ABORTED
  - GET /api/v1/host/stations/:id/analytics/snapshot: net::ERR_ABORTED
- HTTP errors (>=400): 0
- Raw i18n keys: 0
- Horizontal overflow checks failing: 0
- Broken image instances: 0

### API actions and mismatches

| Action | Method | Path | HTTP | Message key |
|---|---|---|---:|---|
    | Host sign-in | POST | /api/v1/host/auth/login | 200 | — |
    | restricted station creation | POST | /api/v1/host/stations | 201 | — |
    | Add category Chairperson | POST | /categories | 201 | — |
    | Add category Secretary | POST | /categories | 201 | — |
    | Rename category | PATCH | /categories/ | 200 | — |
    | Remove renamed category | DELETE | /categories/ | 204 | — |
    | Add Candidate Alice | POST | /candidates | 201 | — |
    | Add Candidate Bob | POST | /candidates | 201 | — |
    | Resume wizard draft | GET | /api/v1/host/stations/ | 200 | — |
    | Add real test voter | POST | /roster/members | 201 | — |
    | Seed existing synthetic duplicate | POST | /roster/members | 201 | — |
    | Import valid CSV rows | POST | /roster/import | 200 | — |
    | Remove synthetic .test roster member before dispatch | DELETE | /api/v1/host/stations/:id/roster/members/:id | 204 | — |
    | Remove synthetic .test roster member before dispatch | DELETE | /api/v1/host/stations/:id/roster/members/:id | 204 | — |
    | Remove synthetic .test roster member before dispatch | DELETE | /api/v1/host/stations/:id/roster/members/:id | 204 | — |
    | Dispatch one real voter invitation | POST | /invitations/dispatch | 200 | — |
    | Launch Restricted station | POST | /launch | 200 | — |
    | open station creation | POST | /api/v1/host/stations | 201 | — |
    | Add category Community Choice | POST | /categories | 201 | — |
    | Add Candidate Alice | POST | /candidates | 201 | — |
    | Add Candidate Bob | POST | /candidates | 201 | — |
    | Launch Open station | POST | /launch | 200 | — |

The reserved .test CSV member was removed before invitation dispatch, so the real invitation was sent only to the explicitly authorized test-voter alias. Recipient addresses and secrets are omitted.

The invitation status request returned HTTP 200, but the capacity notice did not render. The backend response builds queuePending as a numeric count, while the frontend API schema requires a boolean; the UI falls back to “Invitation dispatch is temporarily unavailable.” This is a response-contract mismatch, even though the separate dispatch request succeeded and the invitation job reached SENT.
