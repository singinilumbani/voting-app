# Round 8 — Auth Modal UX Closure

Date: 2026-12-21
Run started: 2026-12-21T05:14:04Z (local 07:14)
Script: [`scripts/15-verify-auth-modal.mjs`](./scripts/15-verify-auth-modal.mjs)
Raw results (ignored temp output): `integration/ui-audit/.tmp/15-auth-modal-results.json`

## Verdict

**PASS — AUTH-UX-1, AUTH-UX-2, and AUTH-UX-3 verified fixed on Desktop and Mobile.**

No `frontend/` or `backend/` application code was modified, no signup form was submitted, and no email verification was triggered.

### PASS / FAIL matrix

| Fix | Desktop `1280x800` | Mobile `390x844` | Evidence |
|---|---|---|---|
| `AUTH-UX-1` — failed Sign In error does not leak across screens | **PASS** | **PASS** | Error count `1` visible only on Sign In; `0` on Step 1, account-type notice, Step 2, reopened Sign In, and Forgot Password |
| `AUTH-UX-2` — Email typing stays in Email (focus not stolen) | **PASS** | **PASS** | Focus stayed on the target input for every character; Email/Username values isolated; unique DOM IDs + labels resolve to own inputs |
| `AUTH-UX-3` — single `"Step 2 of 2"` indicator | **PASS** | **PASS** | DOM text `1`, visible text `1`, visible leaf `1`; `"Step 1 of 2"` also `1` |

### Additional observation (outside the three target fixes, not introduced by Round 8)

**OBS-8-1 (pre-existing, non-blocking for the Round 8 fixes):** arriving at Sign Up Step 2 by clicking **"I understand, continue"** immediately displays four field validation messages (username, email, password, terms) before any user submission. Step 1 shows none (`[]`) in the same flow. This occurred for both `LONG_TERM` and `TEMPORARY` on both viewports. Likely cause: the footer action button is reused across `tier-notice` and `signup`, changing from `type="button"` to `type="submit"` with the signup `form` attribute during the same click, so the browser's default action submits the empty form and surfaces validation errors. The footer structure is unchanged from prior rounds. No signup request was sent (validation blocked submission). The Step 2 screenshots therefore show these field validation messages while the modal title still renders a single `"Step 2 of 2"`. Follow-up fix recommended separately.

## Environment and hygiene

| Check | Result |
|---|---|
| Browser | Visible Chromium (`headless: false`) via `/opt/google/chrome/chrome` |
| Pointer / keyboard input | Real `page.mouse.click()` on bounding boxes + per-character `page.keyboard.type()` with 20 ms delay |
| Direct backend health `http://127.0.0.1:8787/api/v1/health` | HTTP `200` |
| Proxied health `http://localhost:3000/api/v1/health` | HTTP `200` |
| `APP_ENV` | `development` |
| `ENABLE_EMAIL_VERIFICATION` (boolean, not edited) | `false` |
| Signup submission | **Not submitted** (intentional; no verification email sent) |
| Rate-limit `429` responses | `0` |
| `RATE_LIMIT_IP_MULTIPLIER` | Originally absent; temporarily set to `20` while `APP_ENV=development`; restored byte-for-byte in `finally` |
| `RATE_LIMIT_RESTORED` | **`YES`** |
| `backend/.env.local` post-run | Byte-for-byte identical to pre-run (SHA-256 match; no `.env` values printed) |
| `PASSWORD_HASH_ITERATIONS` startup config | **Reported issue:** `.env.local` configures `PASSWORD_HASH_ITERATIONS` above the effective `PASSWORD_HASH_MAX_ITERATIONS` (the max is unset, so the schema default applies). No file was edited. Backend was started with a process-level `PASSWORD_HASH_MAX_ITERATIONS` matching the configured iterations solely for this local run. This is a local config inconsistency to fix separately. |
| Servers / ports after run | Backend and frontend processes stopped; ports `8787` and `3000` not listening |
| Console errors | `4`, all expected `401` resource errors from intentional invalid Sign In attempts; unexpected errors `0` |
| Page errors | `0` |
| Suspense / searchParams warnings | `0` |
| Raw i18n keys | `0` |
| Deep link `/?auth=signin` | Dialog opened directly with `"Sign In"` heading on both viewports |
| Horizontal overflow | Desktop `scrollWidth 1265 <= innerWidth 1280`; Mobile `scrollWidth 375 <= innerWidth 390` |

## AUTH-UX-1 — Error scoping and clearing

`INVALID_CREDENTIALS` = `"The username or password is incorrect."` Looked up inside the dialog and on the destination page after each transition.

| Step | Desktop | Mobile |
|---|---|---|
| `/?auth=signin` opens Sign In dialog directly | PASS | PASS |
| First invalid Sign In → HTTP `401` | PASS | PASS |
| Error visible inside dialog after `401` | count `1`, visible `true` | count `1`, visible `true` |
| Click **Sign Up** → Step 1 (`"Step 1 of 2"`) | error count `0`, visible `false` | error count `0`, visible `false` |
| Select **Long-Term Account** → notice | error count `0`, visible `false` | error count `0`, visible `false` |
| Click **I understand, continue** → Step 2 (`"Step 2 of 2"`) | error count `0`, visible `false` | error count `0`, visible `false` |
| Press `Escape`, close, reopen via **Sign In / Sign Up** | error count `0`, visible `false` | error count `0`, visible `false` |
| Second invalid Sign In → HTTP `401` | PASS, error alert visible | PASS, error alert visible |
| Click **Forgot password?** | `/forgot-password`, dialog closed `true`, error `0` | `/forgot-password`, dialog closed `true`, error `0` |
| Forgot Password email typing (`keyboard.type`) | PASS, focus stayed | PASS, focus stayed |

## AUTH-UX-3 — Step indicator counts

Counts came from a DOM `TreeWalker` over text nodes (DOM occurrences), the dialog's rendered `innerText` (visible occurrences), and visible leaf elements.

| Screen / account type | Viewport | DOM text occurrences | Visible text occurrences | Visible leaf elements |
|---|---|---|---|---|
| `"Step 1 of 2"` after failed Sign In → Sign Up | Desktop | `1` | `1` | `1` |
| `"Step 2 of 2"` after failed Sign In → Sign Up | Desktop | `1` | `1` | `1` |
| `"Step 1 of 2"` — Long-Term | Desktop | `1` | `1` | `1` |
| `"Step 1 of 2"` — Temporary | Desktop | `1` | `1` | `1` |
| `"Step 2 of 2"` — Long-Term | Desktop | `1` | `1` | `1` |
| `"Step 2 of 2"` — Temporary | Desktop | `1` | `1` | `1` |
| `"Step 1 of 2"` after failed Sign In → Sign Up | Mobile | `1` | `1` | `1` |
| `"Step 2 of 2"` after failed Sign In → Sign Up | Mobile | `1` | `1` | `1` |
| `"Step 1 of 2"` — Long-Term | Mobile | `1` | `1` | `1` |
| `"Step 1 of 2"` — Temporary | Mobile | `1` | `1` | `1` |
| `"Step 2 of 2"` — Long-Term | Mobile | `1` | `1` | `1` |
| `"Step 2 of 2"` — Temporary | Mobile | `1` | `1` | `1` |

Visible `"Step 2 of 2"` count is strictly `1` in every measured path; no duplicate step indicator remains.

## AUTH-UX-2 — Input IDs, labels, and real typing

### DOM ID and label mapping (Sign Up Step 2, both account types, both viewports)

| Check | Result |
|---|---|
| Focusable inputs | `5` (username, email, password, confirmPassword, terms checkbox) |
| Focusable inputs with IDs | `5/5` |
| Focusable input IDs | `_r_2_` (username), `_r_3_` (email), `_r_4_` (password), `_r_5_` (confirmPassword), `_r_6_` (checkbox) |
| Duplicate focusable input IDs | `0`; IDs unique `true` |
| All DOM `id` attributes in dialog | `11` total; duplicate DOM IDs `0` |
| Label `for` → control resolution | `5/5` labels point to their own input inside the dialog |
| Label `for` values unique | `true` |
| Each visible input has exactly one label | `true` |
| Hidden `accountType` input | Has no `id`/label by design; excluded from focusable-input checks |

Sign In input IDs were also distinct (`username` vs `password`), and Forgot Password's email input had its own unique ID.

### Real click + `page.keyboard.type()` values

Character-by-character typing with 20 ms delay; `document.activeElement` was checked after **every** character.

| Flow | Before | After typing Email | After typing Username | Focus stayed for every character |
|---|---|---|---|---|
| Sign Up Step 2 — Long-Term (Desktop & Mobile) | email `""`, username `""` | email `"msiyawanthu+test@gmail.com"`, username `""`, active = email ID | username `"audituser"`, email unchanged `"msiyawanthu+test@gmail.com"`, active = username ID | Email: `true` (26/26 chars); Username: `true` (9/9 chars) |
| Sign Up Step 2 — Temporary (Desktop & Mobile) | email `""`, username `""` | email `"msiyawanthu+test@gmail.com"`, username `""`, active = email ID | username `"audituser"`, email unchanged `"msiyawanthu+test@gmail.com"`, active = username ID | Email: `true` (26/26 chars); Username: `true` (9/9 chars) |
| Sign In (Desktop & Mobile) | username `""`, password `""` | n/a | username `"focususer"`; password field typed `"FocusPass123!"`, active = password ID | Username: `true` (9/9 chars); Password: `true` (13/13 chars) |
| Forgot Password (Desktop & Mobile) | email `""` | email `"msiyawanthu+test@gmail.com"`, active = email ID | n/a | `true` (26/26 chars) |

## Regression spot check

- `/?auth=signin` deep link opened the Sign In dialog directly on both viewports.
- Console errors were limited to the four intentional `401` login responses (two per viewport); no unexpected console errors or page errors.
- Zero Suspense/`searchParams` warnings and zero raw i18n keys.
- Mobile horizontal overflow: `false` (`375 <= 390`); Desktop: `false` (`1265 <= 1280`).
- Rate-limit `429` count: `0`.

## Screenshots

- [Sign In invalid-credentials error, Desktop](./screenshots/15-auth-signin-error-desktop.png)
- [Sign Up Step 1 after failed Sign In — no error leaked, Desktop](./screenshots/15-auth-signup-step1-no-error-desktop.png)
- [Sign Up Step 2 — single "Step 2 of 2", Desktop](./screenshots/15-auth-signup-step2-desktop.png) — shows the OBS-8-1 field validation messages on arrival; no sign-in error is present
- [Sign Up Step 2 — single "Step 2 of 2", Mobile](./screenshots/15-auth-signup-step2-mobile.png) — shows the OBS-8-1 field validation messages on arrival
- [Sign Up Step 2 after typing Email and Username, Desktop](./screenshots/15-auth-email-typing-desktop.png)

## Cleanup proof

- `backend/.env.local` restored from saved original bytes in `try ... finally`; post-run SHA-256 equals pre-run SHA-256. `RATE_LIMIT_RESTORED: YES`.
- Backend and frontend dev servers stopped; `ss`/connection checks confirm ports `8787` and `3000` are not listening.
- Only audit files under `integration/ui-audit/` were created/edited by this run (plus the temporary rate-limit line in the restored `backend/.env.local`).
- No commits, pushes, merges, or branch changes were made.
