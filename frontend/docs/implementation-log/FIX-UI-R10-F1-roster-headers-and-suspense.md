# FIX-UI-R10-F1 — Roster header mapping and Suspense route data

- **Date:** 2026-12-21
- **Scope:** `frontend/` only
- **Status:** Complete; all checks pass.

## Roster spreadsheet parser

### Accepted header aliases

Headers are normalized by stripping every UTF-8 BOM (`\uFEFF`), lowercasing,
trimming, replacing underscores/hyphens with spaces, and collapsing whitespace.

| Field | Accepted normalized headers |
| --- | --- |
| First Name | `first name`, `firstname`, `given name` |
| Last Name | `last name`, `lastname`, `surname`, `family name` |
| Email | `email`, `e mail`, `email address`, `e mail address` |

- If two columns map to the same field (for example `Email` and
  `Email Address`), parsing fails with a structured
  `RosterSpreadsheetError("duplicate_columns", fields)`.
- If required fields are absent (for example headers `Name`, `Phone`), parsing
  fails with `RosterSpreadsheetError("missing_columns", fields)` instead of
  returning a silent empty row list.
- An empty workbook/header row reports `missing_columns` for all three fields.

### ExcelJS cell coercion

`coerceCellValue` handles:

- `string` → trimmed string
- `number` / `boolean` / `bigint` → `String(value)`
- `Date` → ISO string
- `{ text, hyperlink }` → `text`, falling back to the hyperlink with a
  case-insensitive `mailto:` prefix removed when text is blank
- `{ richText: [...] }` → concatenated `segment.text`
- `{ formula, result }` and `{ sharedFormula, result }` → recursive result
  extraction (including rich text, hyperlinks, dates and error objects)
- `{ error: "#REF!" }` → `"#REF!"` so downstream validation flags it
- arrays → concatenated recursion
- unknown objects → `""` (never `"[object Object]"`)

First and last names continue through `sanitizeName` after coercion, so
formula-prefixed text (`=`, `+`, `-`, `@`, tab, carriage return) is stripped even
when it came from a formula result or rich-text segment.

Multi-sheet XLSX files use the first worksheet with actual content, skipping an
empty default `Sheet1`. `MAX_ROSTER_FILE_BYTES` (2 MB), `.xlsx,.csv` acceptance,
`.xls` rejection and duplicate-in-batch detection are unchanged.

## RosterImportStep UX

- Added upload help copy: CSV or XLSX up to 2 MB, `.xls` unsupported, accepted
  columns `First Name`, `Last Name`, `Email` or `Email Address`.
- Wired `missing_columns` / `duplicate_columns` to translated Red Ochre error
  banners with translated field labels (no raw dotted keys).
- Manual add now shows a translated `role="status"` confirmation with the saved
  email and refreshes the saved roster.
- Chunked import also refreshes the saved roster when it finishes.
- Added a **Saved roster** preview in Step 3 using `GET .../roster`
  (`pageSize: 5`): live total count, refresh button, status badges and a compact
  table. It refetches after manual add and import, so a newly added member is
  visible without leaving Step 3. It reuses the existing roster table CSS and the
  new shared `RosterStatusBadge`; the table wrapper scrolls internally on mobile
  instead of overflowing the page.

No downloadable sample template existed in the repo, so none was changed.

## Next.js 16 Suspense audit

Routes scanned under `src/app/host/**`, `src/app/s/**`, plus
`/verify-email` and `/reset-password`:

| Route | Finding | Action |
| --- | --- | --- |
| `host/stations/[id]/page.tsx` | `await params` at page top level | Moved into async child inside `<Suspense>` |
| `host/stations/[id]/[tab]/page.tsx` | `await params` + `export const instant = false` | Removed `instant = false`; moved params into Suspense child |
| `host/stations/[id]/edit/page.tsx` | `await params` / `await searchParams` | Moved into Suspense child |
| `host/stations/new/page.tsx` | Already Suspense-wrapped | Verified |
| `s/[publicId]/layout.tsx` | `await params` + `export const instant = false` | Removed `instant = false`; wrapped layout content in Suspense |
| `s/[publicId]/page.tsx` | `use(params)` inside Suspense | Verified |
| `s/[publicId]/ballot/page.tsx` | `use(params)` inside Suspense | Verified |
| `s/[publicId]/vote/page.tsx` | `use(params)` inside Suspense | Verified |
| `s/[publicId]/success/page.tsx` | `use(params)` inside Suspense | Verified |
| `s/[publicId]/results/page.tsx` | `use(params)` + `useSearchParams()` inside Suspense | Verified |
| `verify-email/page.tsx` | `await searchParams` inside Suspense | Verified |
| `reset-password/page.tsx` | `await searchParams` inside Suspense | Verified |
| `host/layout.tsx`, `host/page.tsx`, `host/profile/page.tsx`, `host/billing/page.tsx` | No URL data reads | Verified |

A streaming `<Suspense>` boundary was preferred in every case; no
`export const instant = false` remains in these routes. Fallbacks use
`RouteLoadingFallback` with theme tokens.

## Files changed

- `src/lib/roster/spreadsheet.ts`
- `src/lib/roster/spreadsheet.test.ts`
- `src/components/host/RosterImportStep.tsx`
- `src/components/host/RosterImportStep.test.tsx`
- `src/components/host/RosterTable.tsx`
- `src/components/host/RosterStatusBadge.tsx` (new)
- `src/components/host/SavedRosterPreview.tsx` (new)
- `src/styles/globals.css`
- `src/locales/en.json`
- `src/app/host/stations/[id]/page.tsx`
- `src/app/host/stations/[id]/[tab]/page.tsx`
- `src/app/host/stations/[id]/edit/page.tsx`
- `src/app/s/[publicId]/layout.tsx`
- `src/app/route-suspense.test.tsx` (new)

## Commands run

pnpm was not on `PATH`; the project-pinned pnpm 12.4.1 was run from
`/tmp/opencode` with Node 26.8.2
(`node /tmp/opencode/pnpm-install/package/bin/pnpm.mjs <script>`).

| Command | Result |
| --- | --- |
| `pnpm typecheck` | Pass |
| `pnpm lint` | Pass |
| `pnpm test` | Pass — 59 files, 310 tests |
| `pnpm check:tokens` | Pass |
| `pnpm check:i18n` | Pass — 630 keys checked |
| `pnpm check:api-keys` | Pass — 99 catalog keys |
| `pnpm build` | Pass |

`git status --short -- .` from `frontend/` shows only frontend paths; no path
starts with `../`.
