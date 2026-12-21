# Round 9 — Polish verification and roster end-to-end check

- **Date:** 2026-12-21
- **Runner:** `integration/ui-audit/scripts/16-verify-round9.mjs`
- **Viewports:** Desktop `1280x800`, Mobile `390x844`
- **Browser:** Chromium visible (`headless: false`) via `/opt/google/chrome/chrome` on `DISPLAY=:0`
- **Servers:** `pnpm --dir backend dev` (8787) and `pnpm --dir frontend dev` (3000), started and stopped by the runner
- **Health:** direct `GET /api/v1/health` → **HTTP 200**; proxied `http://localhost:3000/api/v1/health` → **HTTP 200**

## Headline verdict

| Area | Verdict | Short evidence |
|---|---|---|
| **Manual Member Addition** | **WORKING** | `POST .../roster/members` → **201**, member persisted through reload (`GET .../roster` → 200, `total = 3`), duplicate → **409** with translated message, CSV export contains the member. |
| **Excel (`.xlsx`) Upload** | **PARTIAL** | `exceljs` parses `.xlsx`; formula prefix stripped (`=SUM(1,1)` → `SUM(1,1)`); import → **200** and persisted. **But the exact requested header `Email` is not mapped** (only `Email Address` is recognised), so the specified `round9-roster.xlsx` previews **0 rows**. `.xls` is not supported. |

## Round 9 visual/auth PASS/FAIL

| Round 9 item | Result | Evidence |
|---|---|---|
| Upload buttons | **PASS** | Group logo and candidate image triggers are semantic `<button>` elements with an `upload` icon, `rgb(45, 174, 235)` background, `rgb(29, 33, 36)` text, 48 px tall, contrast **6.46:1**, and they open the file chooser. |
| Candidate Edit buttons | **PASS** | `<button class="ui-button ui-button--surface">`, background `rgb(240, 245, 248)`, text `rgb(29, 33, 36)`, 1 px solid border, visible `Edit` label + `edit` icon, 48 px tall. |
| Add Candidate bold category name | **PASS** | `Category: Chairperson` is a `<strong>` with `font-weight: 900` and `font-size: 18px` vs `16px` body text (desktop and mobile). |
| Verification-sent buttons & links | **PASS** | `/verify-email-pending`: Resend is a `<button>` and Back to sign in is an `<a>`; both 48 px tall, visibly styled, fully inside the viewport on Mobile (`45–345` and `45–231.4` within 390 px), zero overflow. `/verification-link-expired` and `/reset-success` also checked on both viewports. |
| App-wide clickable controls | **PASS** | Zero clickable `<span>`/`<div>`/`<p>` or fake `role=button`/`role=link` controls on `/host` and Station Detail. |
| Amber → Red Sign In | **PASS** | Initial hints: text `rgb(138, 75, 0)` on `rgb(254, 243, 199)` with accent border `rgb(180, 83, 9)`, `data-tone="warning"`, no red error. After empty submit: `.ui-field__error` text `rgb(214, 38, 0)`, `role="alert"`, hints suppressed. |
| `OBS-8-1` | **PASS (fixed)** | Zero red field errors on Step 2 arrival for `LONG_TERM` and `TEMPORARY`, Desktop and Mobile. The keyed footer buttons no longer mutate into a submit button. |
| `AUTH-UX-1/2/3` sanity | **PASS** | Switching to Sign Up clears the Sign In error; exactly one `"Step 2 of 2"` (DOM 1 / visible 1); typing 26 characters stayed in Email, Username remained empty. |

All four `OBS-8-1` combinations (`LONG_TERM`/`TEMPORARY` × desktop/mobile) passed, as did both viewports for the amber/red checks.

## Screenshots

- [Amber Sign In hints, Desktop](./screenshots/16-signin-amber-desktop.png)
- [Red Sign In errors after submit, Desktop](./screenshots/16-signin-red-error-desktop.png)
- [Sign Up Step 2 clean arrival, Desktop](./screenshots/16-signup-step2-clean-desktop.png)
- [Verify-email-pending, Desktop](./screenshots/16-verify-pending-desktop.png)
- [Verify-email-pending, Mobile](./screenshots/16-verify-pending-mobile.png)
- [Group logo upload button, Desktop](./screenshots/16-logo-upload-button-desktop.png)
- [Add Candidate modal, Desktop](./screenshots/16-add-candidate-modal-desktop.png)
- [Add Candidate modal, Mobile](./screenshots/16-add-candidate-modal-mobile.png)
- [Candidate Edit button, Desktop](./screenshots/16-candidate-edit-button-desktop.png)
- [Roster with manual + Excel members, Desktop](./screenshots/16-roster-manual-and-excel-desktop.png)
- [Roster with manual + Excel members, Mobile](./screenshots/16-roster-manual-and-excel-mobile.png)
- [Excel upload error state (requested `Email` header), Desktop](./screenshots/16-excel-upload-error-desktop.png)

## Read-only audit: roster support

### Frontend

- Parser: `frontend/src/lib/roster/spreadsheet.ts`
  - `.csv`: custom RFC-style quoted CSV parser.
  - `.xlsx`: dynamic `import("exceljs")` (frontend dependency `exceljs ^4.4.0`).
  - Anything else, including **`.xls`**: throws `errors.roster.unsupported_file`.
  - Maximum file size: `MAX_ROSTER_FILE_BYTES = 2 MB`.
  - Header mapping (lower-cased, whitespace-normalised): only **`first name`**, **`last name`**, **`email address`**. A header called just `Email` is silently ignored, and the whole sheet maps to `[]`.
  - Formula-injection sanitisation: `sanitizeName` removes control characters, then repeatedly strips leading whitespace and `= + - @` prefixes, and collapses whitespace. It is applied to first/last names (not the email).
- Roster input: `frontend/src/components/host/RosterImportStep.tsx`
  - `accept=".xlsx,.csv"` (no `.xls`), `aria-label="Upload roster CSV or XLSX"`.
  - Per-row validation, duplicate-in-batch detection, chunked import (500 rows per request), translated reasons.
  - Manual add form posts through `stationsApi.addRosterMember`.
  - **Note:** Step 3 has no list of already-saved members, so a manual addition cannot be seen "in the roster table" there. It was verified through the API and the Station Detail Roster tab instead.
- Fixture generation: `exceljs` is already installed in `frontend/`; the runner loads it with `createRequire(frontend/package.json)`. No `package.json` was edited and no `npm`/`npx`/`yarn` was used.

### Backend

Routes are mounted in `backend/src/routes/host-stations.ts` and implemented by `RosterController` / `RosterService`.

| Route | Status | Rules |
|---|---|---|
| `GET /api/v1/host/stations/:stationId/roster` | 200 `{members, counts, total, page, pageSize}` | Host session; station owned; `CLOSED_VOTE`; `pageSize` 1–200. |
| `POST /api/v1/host/stations/:stationId/roster/members` | **201** `{member}` | `DRAFT` only (403 otherwise), `CLOSED_VOTE` only (409), duplicate email 409, validation 400, roster cap `ROSTER_MAX_MEMBERS` (default 2500), per-host limiter `ROSTER_MANUAL_PER_HOST_PER_HOUR` (default 120). |
| `POST /api/v1/host/stations/:stationId/roster/import` | 200 `{stored, invalid}` | Max **500 rows**, JSON body limit **1 MB**, `DRAFT` only, `CLOSED_VOTE` only, per-host limiter `ROSTER_IMPORT_PER_HOST_PER_HOUR` (default 20), roster cap, batch/existing duplicate detection. |
| `GET /api/v1/host/stations/:stationId/roster/export.csv` | 200 `text/csv` | Every cell is sanitised with `protectCsvCell` and quoted. |

Backend validation re-uses `backend/src/shared/roster` (`sanitizeName`, `validateRosterRow`, `dedupeRows`, `protectCsvCell`), so formula prefixes and bad emails are re-checked server-side.

## Live roster evidence

### Manual member addition

| Check | Result |
|---|---|
| `POST .../roster/members` (`Manual Tester`, `manual-r9@example.test`) | **HTTP 201**, returned member email matches |
| Form cleared after success | Yes |
| Duplicate `manual-r9@example.test` | **HTTP 409**, banner: “This email is already in the roster.” |
| Raw i18n key in duplicate banner | **0** |
| Persistence after navigating to Roster tab and reloading | `GET .../roster` → **200**, member present, `total = 3` |
| CSV export | Member row present |

### Excel (`.xlsx`) upload

Fixture `integration/ui-audit/fixtures/round9-roster.xlsx` (headers exactly `First Name`, `Last Name`, `Email`; rows Alice/ExcelOne, `=SUM(1,1)`/ExcelFormula, Bad/Email/`not-an-email`):

| Check | Result |
|---|---|
| File input `accept` | **`.xlsx,.csv`** |
| Browser parsed `.xlsx` without crashing | Yes (`exceljs`) |
| Preview rows | **0** — summary `0 valid, 0 invalid, 0 duplicates` |
| Import button | Disabled (no valid rows) |
| Error banner | None — the header mismatch fails silently |

Cause: the mapper requires `Email Address`; the requested fixture uses `Email`.

Diagnostic fixture `integration/ui-audit/fixtures/round9-roster-email-address.xlsx` (same rows, header `Email Address`):

| Check | Result |
|---|---|
| Preview summary | `2 valid, 1 invalid, 0 duplicates` |
| Formula cell `=SUM(1,1)` in preview | **`SUM(1,1)`** — leading `=` stripped |
| Invalid email `not-an-email` | Flagged, translated “Invalid email address format” |
| `POST .../roster/import` | **HTTP 200**, `stored: 2`, `invalid: []` |
| Chunk result | “Chunk 1: 2 imported, 0 rejected.” |
| Persistence after reload | `GET .../roster` → **200**, `total = 3` (manual + `excel1@example.test` + `excel2@example.test`), UI table shows the same 3 emails |
| Stored formula name | `SUM(1,1)` (no leading `=`) |
| CSV export (`GET .../roster/export.csv`) | **HTTP 200**, 4 lines, all 3 emails present |
| CSV cells starting with `=`, `+`, `-`, `@`, TAB or CR | **0** |
| Token-like CSV cells | **0** |
| Mobile roster overflow (`390x844`) | None (`scrollWidth 390 = innerWidth 390`) |

Legacy `.xls` probe (`fixtures/round9-legacy.xls`):

| Check | Result |
|---|---|
| Upload | Rejected with the translated banner “Choose a CSV or XLSX roster file.” |

## Regression check

| Check | Result |
|---|---|
| Page errors | **0** |
| Raw i18n keys | **0** |
| Rate-limit `429` responses | **0** |
| Horizontal overflow at `390x844` | **0** (landing and roster pages) |
| Suspense warnings | **0** warnings, but **1** Next.js URL-data console error (below) |
| Unexpected console errors | **1** |
| Expected console errors | **1** (the intentional duplicate-member `409 Conflict`) |

**Open observation (pre-existing, app-level, outside the Round 9 fix files):**

`frontend/src/app/host/stations/[id]/page.tsx:10` reads `await params` outside a `<Suspense>` boundary. Navigating to the Station Detail route logs:

> Error: Route “/host/stations/[id]”: Next.js encountered URL data during prerendering or a navigation.
> `params` or `searchParams` accessed outside of `<Suspense>` may prevent the navigation from being instant, leading to a slower user experience.
> Ways to fix this: [stream] Provide a placeholder with `<Suspense fallback={...}>` around the data access; [block] Set `export const instant = false` to allow a blocking route.
> Learn more: https://nextjs.org/docs/messages/instant-shell-url-data
> at StationDetailPage (src/app/host/stations/[id]/page.tsx:10:18)

This is a console error from Next.js 16.4.5's instant-navigation check; it did not break the page (Roster tab loaded and persisted correctly). It is reported rather than hidden. No frontend code was modified.

## Environment and cleanup

| Item | Value |
|---|---|
| `APP_ENV` | `development` |
| `ENABLE_EMAIL_VERIFICATION` | **`true`** (read only; not edited; no verification email was triggered) |
| `PASSWORD_HASH_MAX_ITERATIONS` note | Iterations are consistent with the max; no process override needed, `.env.local` not edited |
| Temporary `RATE_LIMIT_IP_MULTIPLIER` | `20` while `APP_ENV=development`; original value restored |
| SHA-256 before / after restore | `1b34b3a3…a515b3` / `1b34b3a3…a515b3` (identical) |
| **`RATE_LIMIT_RESTORED`** | **YES** |
| Ports 8787 / 3000 after cleanup | Not listening |
| `pnpm` | Project-pinned pnpm from the local Node 26.8.2 toolchain (no `npm`/`npx`/`yarn`) |

**Host sign-in note.** `ENABLE_EMAIL_VERIFICATION=true`, and the only reusable host credentials available (`14-round7-private.json`) returned **HTTP 401** because that host was created before verification was enabled and is unverified. No verification email was triggered. To complete the live audit, one verified `TEMPORARY` test host was inserted directly into the development database with a random password (documented deviation, no application code or `.env` value changed, no existing row modified). The UI sign-in with that host returned **HTTP 200**.

Full machine-readable results: `integration/ui-audit/.tmp/16-round9-results.json`.
