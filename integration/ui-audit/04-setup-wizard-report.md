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
| CSV validation/import | PASS | 2 client-valid, 1 invalid; import HTTP 200, 1 stored and 1 rejected as `DUPLICATE_EXISTING`. |
| Synthetic .test row cleanup | PASS | HTTP 204 before dispatch. |
| Daily capacity | VISUAL ISSUE | Capacity notice did not render; configured pool limit is 300 emails/day. The invitation-status response has a frontend/backend schema mismatch (details below). |
| Real invitation dispatch | PASS | HTTP 200; one job SENT, zero jobs with last_error; provider acceptance is confirmed (inbox delivery itself was not independently verified). |
| Restricted launched | PASS | OPEN; identifiers saved to state.json. |
| Open skips Roster/dispatch | PASS | roster=true, dispatch panel absent=true. |
| Open launched | PASS | OPEN; identifiers saved to state.json. |
| Populated dashboard and FAB | PASS | Cards D/M 4/4; FAB D/M true/true. |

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
| Group details | Desktop | PASS | No overflow, broken images, or raw keys; Commissioner loaded. | [screenshot](./screenshots/04-restricted-group-details-desktop.png) |
| Group details | Mobile | PASS | No overflow, broken images, or raw keys; Commissioner loaded. | [screenshot](./screenshots/04-restricted-group-details-mobile.png) |
| Categories | Desktop | PASS | Category add/edit/delete controls worked. | [screenshot](./screenshots/04-restricted-categories-ready-desktop.png) |
| Categories | Mobile | PASS | Category add/edit/delete controls worked. | [screenshot](./screenshots/04-restricted-categories-ready-mobile.png) |
| Candidate modal | Desktop | PASS | Add-candidate dialog and uploader control rendered. | [screenshot](./screenshots/04-restricted-candidate-modal-alice-desktop.png) |
| Candidate modal | Mobile | PASS | Add-candidate dialog and uploader control rendered. | [screenshot](./screenshots/04-restricted-candidate-modal-alice-mobile.png) |
| Draft resume | Desktop | PASS | Reload restored saved draft and offered resume. | [screenshot](./screenshots/04-restricted-draft-resume-prompt-desktop.png) |
| Draft resume | Mobile | PASS | Reload restored saved draft and offered resume. | [screenshot](./screenshots/04-restricted-draft-resume-prompt-mobile.png) |
| Roster CSV validation | Desktop | VISUAL ISSUE | Invalid email reason leaked raw key `roster.reason.invalid_email`. | [screenshot](./screenshots/04-restricted-roster-csv-validation-desktop.png) |
| Roster CSV validation | Mobile | VISUAL ISSUE | Invalid email reason leaked raw key `roster.reason.invalid_email`. | [screenshot](./screenshots/04-restricted-roster-csv-validation-mobile.png) |
| Dispatch / voting window | Desktop | VISUAL ISSUE | Invitation-dispatch-unavailable banner; 300/day capacity notice absent. | [screenshot](./screenshots/04-restricted-dispatch-and-voting-window-desktop.png) |
| Dispatch / voting window | Mobile | VISUAL ISSUE | Invitation-dispatch-unavailable banner; 300/day capacity notice absent. | [screenshot](./screenshots/04-restricted-dispatch-and-voting-window-mobile.png) |
| Open voting window | Desktop | PASS | Roster and dispatch sections are skipped. | [screenshot](./screenshots/04-open-voting-window-desktop.png) |
| Open voting window | Mobile | PASS | Roster and dispatch sections are skipped. | [screenshot](./screenshots/04-open-voting-window-mobile.png) |
| Populated dashboard | Desktop | PASS | Four station cards and floating action button visible; no overflow. | [screenshot](./screenshots/04-dashboard-populated-desktop.png) |
| Populated dashboard | Mobile | PASS | Four station cards and floating action button visible; no overflow. | [screenshot](./screenshots/04-dashboard-populated-mobile.png) |

## Runtime and network findings

- Console warnings/errors: 12
  - error: Failed to load resource: the server responded with a status of 404 (Not Found)
  - error: Error: Route "/host/stations/new": Next.js encountered URL data during prerendering or a navigation.

`params` or `searchParams` accessed outside of `<Suspense>` may prevent the navigation from being instant, leading to a slower user experience.

Ways to fix this:
  - [stream] Provide a placeholder with `<Suspense fallback={...}>` around the data access
  - [block] Set `export const instant = false` to allow a blocking route

Learn more: https://nextjs.org/docs/messages/instant-shell-url-data
    at NewStationPage (about://React/Server/L:%5Cvoting-app%5Cfrontend%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5C%5Broot-of-the-server%5D__1rn-9ksv13ofz._.js?22:28:24)
    at resolveErrorDev (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2029:105)
    at getOutlinedModel (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:1568:28)
    at parseModelString (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:1688:50)
    at reviveModel (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2634:66)
    at reviveModel (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2637:61)
    at reviveModel (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2716:112)
    at parseModel (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2629:16)
    at initializeModelChunk (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:1141:25)
    at resolveModelChunk (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:1039:43)
    at processFullStringRow (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2585:371)
    at processFullBinaryRow (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2507:9)
    at processBinaryChunk (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2614:221)
    at progress (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2801:13)
  - error: Error: Route "/host/stations/new": Next.js encountered URL data during prerendering or a navigation.

`params` or `searchParams` accessed outside of `<Suspense>` may prevent the navigation from being instant, leading to a slower user experience.

Ways to fix this:
  - [stream] Provide a placeholder with `<Suspense fallback={...}>` around the data access
  - [block] Set `export const instant = false` to allow a blocking route

Learn more: https://nextjs.org/docs/messages/instant-shell-url-data
    at NewStationPage (about://React/Server/L:%5Cvoting-app%5Cfrontend%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5C%5Broot-of-the-server%5D__1rn-9ksv13ofz._.js?22:28:24)
    at resolveErrorDev (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2029:105)
    at getOutlinedModel (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:1568:28)
    at parseModelString (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:1688:50)
    at reviveModel (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2634:66)
    at reviveModel (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2637:61)
    at reviveModel (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2716:112)
    at parseModel (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2629:16)
    at initializeModelChunk (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:1141:25)
    at resolveModelChunk (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:1039:43)
    at processFullStringRow (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2585:371)
    at processFullBinaryRow (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2507:9)
    at processBinaryChunk (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2614:221)
    at progress (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2801:13)
  - warning: Missing translation: roster.reason.invalid_email
  - warning: Missing translation: roster.reason.invalid_email
  - warning: Missing translation: roster.reason.invalid_email
  - warning: Missing translation: roster.reason.invalid_email
  - warning: Missing translation: roster.reason.invalid_email
  - warning: Missing translation: roster.reason.invalid_email
  - warning: Missing translation: roster.reason.invalid_email
  - warning: Missing translation: roster.reason.invalid_email
  - error: Error: Route "/host/stations/new": Next.js encountered URL data during prerendering or a navigation.

`params` or `searchParams` accessed outside of `<Suspense>` may prevent the navigation from being instant, leading to a slower user experience.

Ways to fix this:
  - [stream] Provide a placeholder with `<Suspense fallback={...}>` around the data access
  - [block] Set `export const instant = false` to allow a blocking route

Learn more: https://nextjs.org/docs/messages/instant-shell-url-data
    at NewStationPage (about://React/Server/L:%5Cvoting-app%5Cfrontend%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5C%5Broot-of-the-server%5D__1rn-9ksv13ofz._.js?22:28:24)
    at resolveErrorDev (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2029:105)
    at getOutlinedModel (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:1568:28)
    at parseModelString (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:1688:50)
    at reviveModel (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2634:66)
    at reviveModel (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2637:61)
    at reviveModel (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2716:112)
    at parseModel (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2629:16)
    at initializeModelChunk (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:1141:25)
    at resolveModelChunk (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:1039:43)
    at processFullStringRow (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2585:371)
    at processFullBinaryRow (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2507:9)
    at processBinaryChunk (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2614:221)
    at progress (http://localhost:3000/_next/static/chunks/0p88_next_dist_compiled_react-server-dom-turbopack_09on1ap52o35h._.js:2801:13)
- Uncaught exceptions: 0
- Failed requests: 0
- HTTP errors (>=400): 0
- Raw i18n keys: 1
  - roster.reason.invalid_email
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
    | Dispatch one real voter invitation | POST | /invitations/dispatch | 200 | — |
    | Launch Restricted station | POST | /launch | 200 | — |
    | open station creation | POST | /api/v1/host/stations | 201 | — |
    | Add category Community Choice | POST | /categories | 201 | — |
    | Add Candidate Alice | POST | /candidates | 201 | — |
    | Add Candidate Bob | POST | /candidates | 201 | — |
    | Launch Open station | POST | /launch | 200 | — |

The reserved .test CSV member was removed before invitation dispatch, so the real invitation was sent only to the explicitly authorized test-voter alias. Recipient addresses and secrets are omitted.

The invitation status request returned HTTP 200, but the capacity notice did not render. The backend returns `queuePending` as a numeric count (`notSent + queued + failed`), while the frontend API schema requires a boolean. The UI therefore shows “Invitation dispatch is temporarily unavailable.” The separate dispatch request succeeded, and the invitation job reached `SENT`.
