# UI-6: Voter Screens and Results Audit

## Environment

| Check | Result |
|---|---|
| Frontend | HTTP 200 |
| Backend health | HTTP 200 |
| Open station | Saved public ID used; status OPEN |
| Restricted station | Saved public ID used; status OPEN |
| Browser | Visible Chromium (headless: false) |
| Restricted voter token | Entered only by the user in the browser; never captured by audit code or written to results |

## Findings

| Screen / behavior | Result | Observation |
|---|---|---|
| Open ballot content / responsive grid | PASS | One category with two candidates (“Candidate Alice” and “Candidate Bob”); names display in full and the mobile grid is two columns. No Abstain option was visible. |
| Open candidate switching | PASS | Selected A, then B, verifying A unselects and B displays a checkmark. |
| Candidate images / selected treatment | PASS WITH LIMITATION | Placeholder shown; checkmark and selected outline work. No image was configured, so the image blur treatment could not be visually verified. |
| Mandatory selections | PASS | Submit disabled initially=true; enabled after required selections=true; station has one category, so multi-category partial completion was not exercised. |
| Open submit / post-vote | PASS | HTTP 200; confirmation shown: “Open poll: results are not verified.” |
| Open repeat submission | PASS | HTTP 409; This device has already submitted a ballot. |
| Restricted sign-in form / invalid credentials | PASS | Email and token fields plus 12-character helper text rendered. HTTP 401; translated message “The email address or token is incorrect.”; Red Ochre background `rgba(214, 38, 0, 0.082)` / text `rgb(214, 38, 0)`; raw keys=none. |
| Restricted real sign-in / ballot | PASS | Real voter entry succeeded; token captured by audit=false. |
| Restricted ballot UI | PASS | One category with two candidates; candidate names are visible and image placeholders are shown. |
| Restricted submit / post-vote | PASS | HTTP 200; confirmation shown: “Results will be available when voting ends.” |
| Not-found station | VISUAL ISSUE | The not-found page rendered without a crash (heading “Page not found”), but the response was HTTP 200 rather than 404. |

## Responsive screenshots and layout checks

| Flow / stage | Viewport | Result | Checks | Screenshot |
|---|---|---|---|---|
| open / candidate-a-desktop | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-open-candidate-a-desktop-desktop.png) |
| open / candidate-a-desktop | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-open-candidate-a-desktop-mobile.png) |
| open / candidate-b-desktop | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-open-candidate-b-desktop-desktop.png) |
| open / candidate-b-desktop | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-open-candidate-b-desktop-mobile.png) |
| open / complete-desktop | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-open-complete-desktop-desktop.png) |
| open / complete-desktop | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-open-complete-desktop-mobile.png) |
| open / candidate-a-mobile | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-open-candidate-a-mobile-desktop.png) |
| open / candidate-a-mobile | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-open-candidate-a-mobile-mobile.png) |
| open / candidate-b-mobile | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-open-candidate-b-mobile-desktop.png) |
| open / candidate-b-mobile | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-open-candidate-b-mobile-mobile.png) |
| open / complete-mobile | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-open-complete-mobile-desktop.png) |
| open / complete-mobile | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-open-complete-mobile-mobile.png) |
| open / review-confirmation | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-open-review-confirmation-desktop.png) |
| open / review-confirmation | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-open-review-confirmation-mobile.png) |
| open / post-vote | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-open-post-vote-desktop.png) |
| open / post-vote | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-open-post-vote-mobile.png) |
| open / review-confirmation | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-open-review-confirmation-desktop.png) |
| open / review-confirmation | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-open-review-confirmation-mobile.png) |
| restricted / invalid-sign-in | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-restricted-invalid-sign-in-desktop.png) |
| restricted / invalid-sign-in | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-restricted-invalid-sign-in-mobile.png) |
| restricted / candidate-a-desktop | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-restricted-candidate-a-desktop-desktop.png) |
| restricted / candidate-a-desktop | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-restricted-candidate-a-desktop-mobile.png) |
| restricted / candidate-b-desktop | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-restricted-candidate-b-desktop-desktop.png) |
| restricted / candidate-b-desktop | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-restricted-candidate-b-desktop-mobile.png) |
| restricted / complete-desktop | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-restricted-complete-desktop-desktop.png) |
| restricted / complete-desktop | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-restricted-complete-desktop-mobile.png) |
| restricted / candidate-a-mobile | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-restricted-candidate-a-mobile-desktop.png) |
| restricted / candidate-a-mobile | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-restricted-candidate-a-mobile-mobile.png) |
| restricted / candidate-b-mobile | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-restricted-candidate-b-mobile-desktop.png) |
| restricted / candidate-b-mobile | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-restricted-candidate-b-mobile-mobile.png) |
| restricted / complete-mobile | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-restricted-complete-mobile-desktop.png) |
| restricted / complete-mobile | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-restricted-complete-mobile-mobile.png) |
| restricted / review-confirmation | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-restricted-review-confirmation-desktop.png) |
| restricted / review-confirmation | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-restricted-review-confirmation-mobile.png) |
| restricted / post-vote | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-restricted-post-vote-desktop.png) |
| restricted / post-vote | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-restricted-post-vote-mobile.png) |
| not-found / page | desktop | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-not-found-desktop.png) |
| not-found / page | mobile | PASS | overflow=false; broken images=0; Commissioner=true; raw keys=none | [screenshot](./screenshots/06-not-found-mobile.png) |

## Initial screen and not-found checks

| Screen | Viewport | Evidence | Screenshot |
|---|---|---|---|
| open-ballot-initial | desktop | HTTP errors=none; raw keys=none | [screenshot](./screenshots/06-open-ballot-initial-desktop.png) |
| open-ballot-initial | mobile | HTTP errors=none; raw keys=none | [screenshot](./screenshots/06-open-ballot-initial-mobile.png) |
| restricted-sign-in | desktop | HTTP errors=none; raw keys=none | [screenshot](./screenshots/06-restricted-sign-in-desktop.png) |
| restricted-sign-in | mobile | HTTP errors=none; raw keys=none | [screenshot](./screenshots/06-restricted-sign-in-mobile.png) |

## API actions

| Action | Method | Path | HTTP | Message key |
|---|---|---|---:|---|
| Submit Open ballot | POST | /vote/submit | 200 | — |
| Repeat Open ballot submission | POST | /vote/submit | 409 | errors.vote.duplicate_device |
| Invalid Restricted credentials | POST | /vote/enter | 401 | errors.vote.invalidCredentials |
| Submit Restricted ballot | POST | /vote/submit | 200 | — |

## Browser runtime findings

- Console warnings/errors: 16
  - warning: %c%s%c API_PROXY_SECRET is not configured; x-proxy-secret will be omitted. background: #e6e6e6;background: light-dark(rgba(0,0,0,0.1), rgba(255,255,255,0.25));color: #000000;color: light-dark(#000000, #ffffff);border-radius: 2px  Prefetch  
  - error: Failed to load resource: the server responded with a status of 404 (Not Found)
  - error: Error: Route "/s/[publicId]": Next.js encountered URL data during prerendering or a navigation.

`params` or `searchParams` accessed outside of `<Suspense>` may prevent the navigation from being instant, leading to a slower user experience.

Ways to fix this:
  - [stream] Provide a placeholder with `<Suspense fallback={...}>` around the data access
  - [block] Set `export const instant = false` to allow a blocking route

Learn more: https://nextjs.org/docs/messages/instant-shell-url-data
    at PublicStationLayout (about://React/Server/L:%5Cvoting-app%5Cfrontend%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5Csrc_0xt30dorqv6rl._.js?39:26:26)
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
  - error: Error: Route "/s/[publicId]/ballot": Next.js encountered URL data during prerendering or a navigation.

`params` or `searchParams` accessed outside of `<Suspense>` may prevent the navigation from being instant, leading to a slower user experience.

Ways to fix this:
  - [stream] Provide a placeholder with `<Suspense fallback={...}>` around the data access
  - [block] Set `export const instant = false` to allow a blocking route

Learn more: https://nextjs.org/docs/messages/instant-shell-url-data
    at PublicStationLayout (about://React/Server/L:%5Cvoting-app%5Cfrontend%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5Csrc_0xt30dorqv6rl._.js?39:26:26)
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
  - error: Error: Route "/s/[publicId]/ballot": Next.js encountered URL data during prerendering or a navigation.

`params` or `searchParams` accessed outside of `<Suspense>` may prevent the navigation from being instant, leading to a slower user experience.

Ways to fix this:
  - [stream] Provide a placeholder with `<Suspense fallback={...}>` around the data access
  - [block] Set `export const instant = false` to allow a blocking route

Learn more: https://nextjs.org/docs/messages/instant-shell-url-data
    at PublicStationLayout (about://React/Server/L:%5Cvoting-app%5Cfrontend%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5Csrc_0xt30dorqv6rl._.js?35:26:26)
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
  - error: Error: Route "/s/[publicId]/ballot": Next.js encountered URL data during prerendering or a navigation.

`params` or `searchParams` accessed outside of `<Suspense>` may prevent the navigation from being instant, leading to a slower user experience.

Ways to fix this:
  - [stream] Provide a placeholder with `<Suspense fallback={...}>` around the data access
  - [block] Set `export const instant = false` to allow a blocking route

Learn more: https://nextjs.org/docs/messages/instant-shell-url-data
    at PublicStationLayout (about://React/Server/L:%5Cvoting-app%5Cfrontend%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5Csrc_0xt30dorqv6rl._.js?27:26:26)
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
  - error: Error: Route "/s/[publicId]/success": Next.js encountered URL data during prerendering or a navigation.

`params` or `searchParams` accessed outside of `<Suspense>` may prevent the navigation from being instant, leading to a slower user experience.

Ways to fix this:
  - [stream] Provide a placeholder with `<Suspense fallback={...}>` around the data access
  - [block] Set `export const instant = false` to allow a blocking route

Learn more: https://nextjs.org/docs/messages/instant-shell-url-data
    at PublicStationLayout (about://React/Server/L:%5Cvoting-app%5Cfrontend%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5Csrc_0xt30dorqv6rl._.js?27:26:26)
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
  - error: Error: Route "/s/[publicId]/ballot": Next.js encountered URL data during prerendering or a navigation.

`params` or `searchParams` accessed outside of `<Suspense>` may prevent the navigation from being instant, leading to a slower user experience.

Ways to fix this:
  - [stream] Provide a placeholder with `<Suspense fallback={...}>` around the data access
  - [block] Set `export const instant = false` to allow a blocking route

Learn more: https://nextjs.org/docs/messages/instant-shell-url-data
    at PublicStationLayout (about://React/Server/L:%5Cvoting-app%5Cfrontend%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5Csrc_0xt30dorqv6rl._.js?27:26:26)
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
  - error: Failed to load resource: the server responded with a status of 409 (Conflict)
  - error: Failed to load resource: the server responded with a status of 404 (Not Found)
  - error: Error: Route "/s/[publicId]/vote": Next.js encountered URL data during prerendering or a navigation.

`params` or `searchParams` accessed outside of `<Suspense>` may prevent the navigation from being instant, leading to a slower user experience.

Ways to fix this:
  - [stream] Provide a placeholder with `<Suspense fallback={...}>` around the data access
  - [block] Set `export const instant = false` to allow a blocking route

Learn more: https://nextjs.org/docs/messages/instant-shell-url-data
    at PublicStationLayout (about://React/Server/L:%5Cvoting-app%5Cfrontend%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5Csrc_0xt30dorqv6rl._.js?35:26:26)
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
  - error: Error: Route "/s/[publicId]/vote": Next.js encountered URL data during prerendering or a navigation.

`params` or `searchParams` accessed outside of `<Suspense>` may prevent the navigation from being instant, leading to a slower user experience.

Ways to fix this:
  - [stream] Provide a placeholder with `<Suspense fallback={...}>` around the data access
  - [block] Set `export const instant = false` to allow a blocking route

Learn more: https://nextjs.org/docs/messages/instant-shell-url-data
    at PublicStationLayout (about://React/Server/L:%5Cvoting-app%5Cfrontend%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5Csrc_0xt30dorqv6rl._.js?27:26:26)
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
  - error: Error: Route "/s/[publicId]/vote": Next.js encountered URL data during prerendering or a navigation.

`params` or `searchParams` accessed outside of `<Suspense>` may prevent the navigation from being instant, leading to a slower user experience.

Ways to fix this:
  - [stream] Provide a placeholder with `<Suspense fallback={...}>` around the data access
  - [block] Set `export const instant = false` to allow a blocking route

Learn more: https://nextjs.org/docs/messages/instant-shell-url-data
    at PublicStationLayout (about://React/Server/L:%5Cvoting-app%5Cfrontend%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5Csrc_0xt30dorqv6rl._.js?27:26:26)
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
  - error: Failed to load resource: the server responded with a status of 401 (Unauthorized)
  - error: Error: Route "/s/[publicId]/success": Next.js encountered URL data during prerendering or a navigation.

`params` or `searchParams` accessed outside of `<Suspense>` may prevent the navigation from being instant, leading to a slower user experience.

Ways to fix this:
  - [stream] Provide a placeholder with `<Suspense fallback={...}>` around the data access
  - [block] Set `export const instant = false` to allow a blocking route

Learn more: https://nextjs.org/docs/messages/instant-shell-url-data
    at PublicStationLayout (about://React/Server/L:%5Cvoting-app%5Cfrontend%5C.next%5Cdev%5Cserver%5Cchunks%5Cssr%5Csrc_0xt30dorqv6rl._.js?27:26:26)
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
  - error: Error: Route "/s/[publicId]": Next.js encountered the unstable value `Date.now()` while prerendering.

This value can change between renders, so it must be either prerendered or computed later.

Ways to fix this:
  - [dynamic] Render at request time by adding a dynamic data access (e.g. `await connection()`) before this call
  - [cache] Prerender and cache the value with `"use cache"`
  - [client] Render the value on the client with `"use client"`
  - [measure] If the value is for telemetry, use a timing API such as `performance.now()`

Learn more: https://nextjs.org/docs/messages/blocking-prerender-current-time
    at PublicStationLayout (<anonymous>:1:28)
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
- Uncaught page errors: 0
- Failed network requests: 0
- HTTP errors: 2
  - POST /api/v1/public/stations/:publicId/vote/submit: 409 (errors.vote.duplicate_device)
  - POST /api/v1/public/stations/:publicId/vote/enter: 401 (errors.vote.invalidCredentials)

## Notes

- Candidate details, token values, email addresses, request bodies, authorization headers, and query-string access tokens are not recorded in this report or results JSON.
- Candidate cards use image placeholders; the selected outline and checkmark work. The subtle image blur is not verifiable on placeholders and requires configured candidate photos.
- Each saved station has one category, so the initial disabled / completed enabled state was checked, but incomplete selections across multiple categories could not be exercised.
- The repeated Open submission is a deliberate duplicate-protection check; its API result and user-facing response are recorded above.
- The HTTP 401 and 409 are expected responses from the invalid-sign-in and repeat-vote checks. The not-found page itself rendered without a crash, but returned HTTP 200 instead of 404.
