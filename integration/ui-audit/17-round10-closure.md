# Round 10 Closure — FIX-R10-F1 and Read-Only Investigations

Date: 2026-12-21
Branch: `fix/ambiguity-fixes`
Scope: `integration/ui-audit/` only. No backend or frontend application code was modified by this round.

## Part 1 — Read-only investigations

### 1. `14-round7-private.json` host and unverified sign-in UX

The file exists at `integration/ui-audit/.tmp/14-round7-private.json` (mode `600`, inside the gitignored `.tmp/` directory). It was inspected programmatically; no username, email, password, or hash is reproduced here.

| Check | Result |
|---|---|
| Host present in local Linux dev DB | Yes — username match `true`, email match `true` |
| `email_verified_at` | `NULL` (unverified) |
| `account_type` | `TEMPORARY` |
| `created_at` | 2026-12-20 |
| Stations owned | 1 |

**What an unverified host sees on sign-in while `ENABLE_EMAIL_VERIFICATION=true`:**

- Backend: `backend/src/services/host-auth.service.ts` (`signIn`) validates the password, then rejects when `enableEmailVerification && user.emailVerifiedAt === null` with `UnauthorizedError(MESSAGE_KEYS.errors.hostAuth.invalidCredentials)` → HTTP `401` with the generic `errors.host_auth.invalid_credentials` key.
- There is **no** distinct unverified-account error key and **no** resend-verification affordance in the sign-in response.
- Frontend: `frontend/src/components/auth/AuthDialog.tsx` (`completeSignIn`) shows the translated generic error under the Sign In form. The resend-verification UI exists only on the post-signup `/verify-email-pending` page (`AuthPages.tsx`), which a returning unverified host never reaches from Sign In.

**Assessment:** the generic `401` looks **intentional** anti-enumeration behavior (it does not reveal whether the account exists or is merely unverified). The **UX gap** is frontend-side: a returning unverified host gets "username or password is incorrect" with no hint that verification is the blocker and no resend path. Worth discussing with the owner; not a security defect.

### 2. Round 9 synthetic dev-DB hosts and gitignore hygiene

Read-only query against the local dev DB. Only counts and non-identifying fields are reported.

| Field | Result |
|---|---|
| Synthetic Round 9 hosts | 2 |
| `account_type` | `TEMPORARY` (both) |
| Email verified | `true` (both) |
| `created_at` | 2026-12-21 (both) |
| Stations owned | 1 each (2 total; 7 stations exist in the dev DB overall) |

**Cleanup recommendation:** when they are no longer needed, remove the 2 synthetic hosts and their 2 stations plus dependent roster rows from the dev DB. Nothing was deleted by this audit, and their generated passwords were never saved, so they cannot be used to sign in anyway. Cleanup needs your explicit approval.

**Gitignore check:**

| Path | Ignored? | Rule / note |
|---|---|---|
| `integration/ui-audit/.tmp/` | Yes | `integration/ui-audit/.gitignore`: `.tmp/` |
| `integration/ui-audit/.tmp/14-round7-private.json` | Yes | inherits `.tmp/` |
| any `*private*.json` in `integration/ui-audit/` | Yes | the only one is under `.tmp/` |
| `integration/ui-audit/fixtures/` | No | tracked evidence directory by design |
| `backend/.env.local` | Yes | `backend/.gitignore`: `.env*` |

**Flag:** no credential file is unignored. The generated Round 10 fixture binaries under `integration/ui-audit/fixtures/` are **not** gitignored and show as untracked; they contain no secrets. Recommend either committing them as evidence or adding a narrow ignore rule.

### 3. Backend roster parity (read-only)

- `backend/src/shared/roster/roster.ts` defines `RosterRowInput` as `{ firstName?, lastName?, email? }` and validates only those canonical keys. No server-side code assumes an `Email Address`-only column.
- `backend/src/routes/host-stations.ts` exposes `GET /roster`, `POST /roster/import`, `POST /roster/members`, `PATCH/DELETE /roster/members/:memberId`, and `GET /roster/export.csv`.
- `backend/docs/api.md` and `frontend/docs/api-reference.md` roster sections are **identical** (`diff` clean): same endpoints, payloads, status codes, and response shapes. No frontend-doc drift.

## Part 2 — Live verification of `FIX-R10-F1`

Visible Chromium (`headless: false`), Desktop `1280x800` and Mobile `390x844`. Fresh `DRAFT` Restricted (`CLOSED_VOTE`) station `bac78b89-8c35-4113-85fa-f2544d6719eb`. Sign-in used a fresh host created through the real signup flow and a real inbox verification click; no DB rows were inserted or changed by the audit.

Environment: `APP_ENV=development`, `ENABLE_EMAIL_VERIFICATION=true`, `PASSWORD_HASH_ITERATIONS <= PASSWORD_HASH_MAX_ITERATIONS` consistent (`true`). `GET /api/v1/health` direct HTTP `200` and proxied HTTP `200`.

### PASS/FAIL table

| Test | Checks | Result |
|---|---|---|
| A — `Email` header `.xlsx` | Preview exactly `2 valid, 1 invalid, 0 duplicates`; first names `Alice`, `SUM(1,1)`, `Bad` (no leading `=`); invalid row reason `Invalid email address format` (translated, 0 raw i18n keys); import HTTP `200`, `stored: 2` | **PASS** |
| B — `Email Address` header + ExcelJS `mailto:` hyperlink + formula cell | Preview `2 valid, 0 invalid, 0 duplicates`; `hyper@example.test` extracted from `{ text, hyperlink }`; no `[object Object]`; formula cell coerced to `2`; import HTTP `200`, `stored: 2`; both rows persisted across reload | **PASS** |
| C — missing-header `.xlsx`, UTF-8 BOM `.csv`, legacy `.xls` | Missing headers show the visible banner `Could not find required columns: First Name, Last Name, Email (or Email Address).` (not a silent zero-row preview); BOM CSV previews `1 valid, 0 invalid, 0 duplicates`; `.xls` shows `Choose a CSV or XLSX roster file.` | **PASS** |
| D — Step 3 manual add + persistence + export | `POST …/roster/members` HTTP `201`; notice `Added manual-r10@example.test to the roster.`; email and updated saved count visible inside Step 3 without navigating; `GET …/roster` HTTP `200` with 5 members after reload; `GET …/roster/export.csv` HTTP `200`, 0 dangerous-prefix cells, 0 token-like cells | **PASS** |
| E — Next.js URL-data/Suspense console | All 5 host routes HTTP `200`: `/host`, `/host/stations/new`, `/host/stations/[id]`, `…/[id]/roster`, `…/[id]/analytics`; **0** `instant-shell-url-data` / `params or searchParams accessed outside of <Suspense>` errors or warnings; 0 page errors; 0 raw i18n keys; 0 `429`; 0 horizontal overflow at `390x844` | **Suspense/URL-data: PASS**; **404 status: FAIL** (HTTP `200`, 1 console error) — see below |

### 404-route finding (honest FAIL on the expected status)

`/s/does-not-exist-123` renders the correct not-found UI (`Page not found` / `The page you requested could not be found.`) but in dev returns **HTTP `200`**, not the expected `404`, and logs **1 console error**: `Route "/s/[publicId]": Next.js encountered the unstable value Date.now() while prerendering` (attributed to `PublicStationLayout` at `layout.tsx:45`). This was reproduced with direct Chromium probes. The change is likely related to removing `export const instant = false` and wrapping the layout content in `<Suspense>` (streaming sends the `200` shell before `notFound()` resolves). No frontend application code was modified by this audit.

### Other exact results

| Item | Result |
|---|---|
| Station create | HTTP `201` |
| Import A / Import B | HTTP `200` / HTTP `200` (`stored: 2` each) |
| Roster read after reload | HTTP `200`, total `5` |
| CSV export | HTTP `200`; header `first_name,last_name,email,dispatch_status,has_voted` |
| `429` count | `0` |
| `ENABLE_EMAIL_VERIFICATION` | `true` |
| `RATE_LIMIT_RESTORED` | **YES** — SHA-256 identical before/after (`1b34b3a3…a515b3`), byte-for-byte |
| Ports `8787` / `3000` after stop | Not listening |

### Screenshots

- [Excel `Email` header preview, Desktop](./screenshots/17-excel-email-header-preview-desktop.png)
- [Missing-header error banner, Desktop](./screenshots/17-excel-missing-headers-error-desktop.png)
- [Saved members inside Step 3, Desktop](./screenshots/17-step3-saved-members-desktop.png)
- [Saved members inside Step 3, Mobile](./screenshots/17-step3-saved-members-mobile.png)

Raw evidence: `integration/ui-audit/.tmp/17-round10-results.json` (gitignored). Script: `integration/ui-audit/scripts/17-verify-round10.mjs`.
