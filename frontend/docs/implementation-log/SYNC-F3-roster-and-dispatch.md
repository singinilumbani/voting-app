# SYNC-F3: Roster and dispatch

- Date: 2026-12-12
- Goal: implement the frontend roster import/management flow, invitation dispatch panel, and D3/D4/D7 UI/D13 support.
- Branch verified: `fix/ambiguity-fixes`

## Files created

- `src/components/host/DispatchPanel.tsx`
- `src/components/host/DispatchPanel.test.tsx`
- `src/components/host/RosterImportStep.tsx`
- `src/components/host/RosterImportStep.test.tsx`
- `src/components/host/RosterTable.tsx`
- `src/components/host/RosterTable.test.tsx`
- `src/lib/roster/spreadsheet.ts`
- `src/lib/roster/spreadsheet.test.ts`
- `src/lib/shared/roster.ts`
- `src/lib/shared/roster.test.ts`
- `docs/test-vectors/roster-validation.json`

## Files changed

- `src/components/host/StationWizard.tsx` - integrates the Restricted-only roster step and invitation dispatch panel; Open skips roster/dispatch.
- `src/components/host/StationDetail.tsx` - adds the Restricted-only Roster tab.
- `src/lib/api/schemas.ts` - validates roster, import, dispatch, resend, and invitation-status responses.
- `src/lib/api/stations.ts` - adds roster CRUD/import/export and invitation API calls with request validation.
- `src/lib/shared/index.ts` - exports roster validation helpers.
- `src/locales/en.json` - adds roster, validation, and dispatch labels/errors.
- `src/mocks/handlers.ts` - implements roster/invitation API mocks, including validation, duplicates, locks, and dispatch counts.
- `src/styles/globals.css` - styles roster tables, invalid rows, status chips, and dispatch progress using existing design tokens.
- `docs/screens.md` - documents the roster import, dispatch, roster detail, and lock states.

No files were deleted.

The ExcelJS dependency and its lockfile entry were already present in the worktree from the approved F2 change; this sync did not add dependencies.

## Decisions and deviations

- The backend shared roster module was unavailable. Per the instruction to proceed, `src/lib/shared/roster.ts` is a frontend fallback implementation, not a byte-for-byte copy of the backend module. It normalizes names/email, removes spreadsheet formula prefixes from names, validates practical email syntax and field lengths, and passes the copied roster vectors. Reconcile it with the canonical backend module when that copy is available.
- The spreadsheet UI/parser supports `.csv` and `.xlsx`, and lazy-loads ExcelJS only when parsing an XLSX roster. ExcelJS does not read legacy `.xls`; that format is not accepted. Convert legacy `.xls` files to `.xlsx` or provide an approved compatible parser before claiming `.xls` support.
- Imports are sent as JSON in requests of at most 500 rows. Server-rejected rows remain in the validation table with translated reasons; successful rows are removed and per-chunk stored/rejected counts are shown.
- Invitation status is refreshed every five seconds only while the page is visible and the queue reports pending work. Failed-member resend is available in DRAFT/OPEN; roster edits/deletes are DRAFT-only.
- Existing start-voting confirmation on station detail displays the not-yet-SENT count. The wizard's existing launch action still calls the separate launch endpoint; the API copy does not clarify whether that action should open voting or hand off to the start-voting confirmation. Confirm the expected launch/start-voting sequence before changing this behavior.

## Validation run

- `pnpm typecheck` - passed.
- `pnpm lint` - passed.
- `pnpm test` - passed, 37 files / 142 tests.
- `pnpm check:tokens` - passed.
- `pnpm check:i18n` - passed, 586 keys checked.
- `pnpm build` - passed.

## Manual steps for the owner

- Refresh `docs/reference/backend-shared` with the canonical roster module, copy it unchanged when available, and reconcile the frontend fallback against it and the test vectors.
- Convert legacy `.xls` rosters to `.xlsx` or approve a compatible parser if `.xls` input remains required.
- Confirm the wizard launch versus start-voting contract with the backend owner.
- Verify the roster/import/invitation endpoints against the refreshed backend implementation and ensure the backend enforces the same validation, uniqueness, lock, and 500-row rules.

## Changes needed outside frontend

- Provide the canonical `src/shared/roster` source in the backend-shared reference copy; the frontend was explicitly kept within its workspace.
- No backend files were changed.

## Open questions and limitations

- The supplied roster vectors do not define every email edge case or every duplicate/import error shape. The fallback validator is best-effort until replaced/reconciled with the backend source.
- Legacy `.xls` is not supported by the approved ExcelJS parser.
- The documented launch endpoint and the start-voting endpoint have overlapping lifecycle implications; the frontend preserves the existing wizard launch flow and existing detail-page start-voting confirmation pending clarification.
