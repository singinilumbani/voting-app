# Round 11 Closure — FIX-R11-F1 (public 404) and FIX-R11-F2 (auth warnings)

Date: 2026-12-21
Branch: `fix/ambiguity-fixes`
Scope: `integration/ui-audit/` only. No backend or frontend application code was modified by this round.

## Environment

| Item | Result |
|---|---|
| `APP_ENV` | `development` |
| `ENABLE_EMAIL_VERIFICATION` | `true` |
| Health direct / proxied | HTTP `200` / HTTP `200` |
| Rate-limit override | `RATE_LIMIT_IP_MULTIPLIER=20` temporarily, only while `APP_ENV=development` |
| `RATE_LIMIT_RESTORED` | **YES** — SHA-256 identical before/after, byte-for-byte |
| `429` responses | `0` |
| Ports `8787` / `3000` after stop | Not listening |

No signup was submitted, so no verification email was triggered and no DB rows were written.

## Test A — Public 404 status and console errors: **PASS**

Raw HTTP status (Node `fetch`, redirect `manual`) and Chromium main-document status were both checked for every route.

| Route | Raw HTTP | Chromium document | Not-found UI | `Date.now()` errors | URL-data / `<Suspense>` errors |
|---|---|---|---|---|---|
| `/s/does-not-exist-123` | **404** | **404** | Yes | **0** | **0** |
| `/s/does-not-exist-123/ballot` | 404 | 404 | Yes | 0 | 0 |
| `/s/does-not-exist-123/vote` | 404 | 404 | Yes | 0 | 0 |
| `/s/does-not-exist-123/results` | 404 | 404 | Yes | 0 | 0 |
| `/s/does-not-exist-123/success` | 404 | 404 | Yes | 0 | 0 |

- Not-found UI text: `Page not found` / `The page you requested could not be found.`
- Open-station spot check: one `OPEN` station exists in the dev DB; its public route returned HTTP `200` (publicId `6a69b22c3a20b19bb2bd484ec6085a18`).
- Screenshot: [18-public-404-desktop.png](./screenshots/18-public-404-desktop.png)

**Separate dev-only diagnostic (reported, not hidden):** the four nested routes emit 10 Next.js "Could not validate `instant`" / "validate instant UI" console errors (2 per route); the base route emits none. The implementation log documents this dev-only instant-validation diagnostic when an opted-out route intentionally throws `notFound()`. They are **not** `Date.now()`, URL-data, or `<Suspense>` errors, and the HTTP status is a true `404`.

## Test B — Sign In has zero pre-input warnings: **PASS**

| Check | Desktop | Mobile |
|---|---|---|
| `[data-tone="warning"]` elements | 0 | 0 |
| Visible `#BA5C2D` elements | 0 | 0 |
| Visible `#F89B37` elements | 0 | 0 |
| Old amber text/container (`#8A4B00` / `#FEF3C7`) | 0 | 0 |
| Red errors before input | 0 | 0 |

- Empty Sign In submit: red `.ui-field__error` / `role="alert"` appears with computed `rgb(214, 38, 0)`.
- `AUTH-UX-1`: the Sign In red error clears immediately after switching to Sign Up.
- `/forgot-password`: 0 warning-tone elements, 0 `#BA5C2D`, 0 `#F89B37`, 0 old amber, 0 red errors before input.
- Screenshots: [Desktop](./screenshots/18-signin-clean-no-warnings-desktop.png), [Mobile](./screenshots/18-signin-clean-no-warnings-mobile.png), [Red submit](./screenshots/18-signin-red-submit-desktop.png)

## Test C — Sign Up Step 2 warning styling: **PASS**

Verified for `LONG_TERM` and `TEMPORARY`, Desktop and Mobile (4 cases). The first run observed `#F89B37`; after the owner granted a one-time frontend change, the warning token was corrected to `#BA5C2D` with white text, and the final live run re-verified it.

| Property | Final actual (4/4 cases) | Round 11 target |
|---|---|---|
| Helper background | `rgb(186, 92, 45)` (`#BA5C2D`) | `rgb(186, 92, 45)` (`#BA5C2D`) |
| Helper text color | `rgb(255, 255, 255)` (White) | readable text |
| Left accent border | `rgb(29, 33, 36)` (Carbon, 3 px) | — |
| Elements matching `#BA5C2D` | **3 per case** | > 0 |
| Elements matching `#F89B37` | **0** | **0** |
| WCAG contrast (White on `#BA5C2D`) | **4.51:1** | `>= 4.5:1` (PASS) |

Other Step 2 checks all pass in 4/4 cases:

- Red field errors on arrival: **0** (`OBS-8-1` remains fixed).
- Exactly 1 visible `Step 2 of 2` (`AUTH-UX-3`).
- 0 raw i18n keys; 0 horizontal overflow at `390x844`.
- Empty submit: 4 failing fields switch to red `rgb(214, 38, 0)` with `role="alert"`.

Screenshots: [Desktop](./screenshots/18-signup-step2-ba5c2d-desktop.png), [Mobile](./screenshots/18-signup-step2-ba5c2d-mobile.png), [Red submit](./screenshots/18-signup-step2-red-submit-desktop.png)

## Test D — Regression spot check: **PASS**

| Check | Result |
|---|---|
| `GET /favicon.ico` | HTTP `200`, `image/x-icon` |
| Unexpected console errors | 0 (the 10 instant-validation diagnostics above are tracked separately) |
| Page errors | 0 |
| Duplicate MSW warnings | 0 |
| Raw i18n keys | 0 |
| `429` responses | 0 |
| Horizontal overflow at `390x844` | 0 |
| Host routes (`/host`, `/host/stations/new`, `/host/stations/[id]`) | **Skipped for auth** — no existing verified session; no signup and no DB insert performed |

## Round 11 summary

| Test | Result |
|---|---|
| A — public 404 + zero `Date.now` / `<Suspense>` errors | **PASS** |
| B — Sign In zero pre-input warnings | **PASS** |
| C — Sign Up Step 2 `#BA5C2D` warnings | **PASS** — `#BA5C2D` with white text; 0 `#F89B37`; contrast `4.51:1` |
| D — regression spot check | **PASS** |

Raw evidence: `integration/ui-audit/.tmp/18-round11-results.json` (gitignored). Script: `integration/ui-audit/scripts/18-verify-round11.mjs`.
