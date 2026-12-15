# FIX-F1: API reference canonicalization

- Date: 2026-12-13
- Goal: make `docs/api-reference.md` the canonical frontend API reference and add a reliable local Markdown link check.

## Findings

- Both `docs/api-reference.md` and `docs/reference/api.md` existed.
- `docs/api-reference.md` was newer and contained the refreshed v4 contract.
- `docs/reference/api.md` was a retired v3 copy that only pointed to `docs/api-reference.md`.
- `docs/api-reference.md` and `docs/reference/api.md` were not identical.
- The current code, scripts, and active documentation already refer to `docs/api-reference.md`; older implementation logs recorded the earlier `docs/reference/api.md` workflow.
- `.github/copilot-instructions.md` does not exist in this frontend workspace, so there was no old path to update there.

## Files created

- `scripts/check-docs.mjs`
- `docs/implementation-log/FIX-F1-api-reference.md`

## Files changed

- `docs/api-reference.md`
- `docs/DEVELOPMENT.md`
- `docs/README.md`
- `docs/Frontend_ambiguities.md`
- `docs/spec-sync/frontend-plan.md`
- `docs/spec-sync/frontend-traceability.md`
- `package.json`

## Files deleted

- `docs/reference/api.md`

## Decisions and deviations

- Kept `docs/api-reference.md` because it is the newer refreshed v4 contract.
- Removed `docs/reference/api.md` because it was retired v3 documentation and duplicated the canonical contract.
- Added an HTML header comment to `docs/api-reference.md` with the exact refresh procedure sentence requested.
- Added `pnpm check:docs`, which scans Markdown files under `docs/` except `docs/implementation-log/`, resolves local targets, and fails on missing files.
- Updated active current-doc links to `docs/api-reference.md`.
- Converted evidence links to removed v4 files in `docs/spec-sync/frontend-plan.md` into plain code references so the docs checker does not report removed files as links.
- Removed nonexistent `designs/` and `build-prompts/` links from `docs/README.md`; corrected the ambiguities link to `Frontend_ambiguities.md`.
- No `.github/copilot-instructions.md` exists, so no file was created or edited for that path.
- Historical implementation logs were not rewritten.

## Old references remaining in historical implementation logs

The following historical logs still mention `docs/reference/api.md`:

- `docs/implementation-log/F2-infrastructure.md`
- `docs/implementation-log/F4-landing-and-host-auth.md`
- `docs/implementation-log/F5-dashboard-and-wizard.md`
- `docs/implementation-log/F6-station-detail.md`
- `docs/implementation-log/F7-approval-queue.md`
- `docs/implementation-log/F8-analytics.md`
- `docs/implementation-log/F12-remaining-screens.md`
- `docs/implementation-log/SYNC-F5-analytics-e2e-cleanup.md`

These references are intentionally preserved as historical evidence.

## Commands run

- `git branch --show-current`
- `git diff --no-index --stat -- docs/reference/api.md docs/api-reference.md`
- `git rm -- docs/reference/api.md`
- `pnpm check:docs`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- `pnpm check:tokens`
- `pnpm check:i18n`
- `pnpm build`
- `git status --short`

## Test results

- `pnpm check:docs`: passed after fixing active broken links.
- `pnpm typecheck`: passed.
- `pnpm lint`: passed.
- `pnpm test`: passed, 42 test files and 168 tests.
- `pnpm check:tokens`: passed.
- `pnpm check:i18n`: passed, 600 keys checked.
- `pnpm check:docs`: passed after the README cleanup.
- `pnpm build`: passed. Next.js emitted the existing `middleware` convention deprecation warning.

## Manual steps

- Run the PowerShell refresh commands in `docs/DEVELOPMENT.md` from the repository root when backend copies change.
- Replace the example absolute checkout path in those commands if the repository is not at `L:\voting-app`.
- If a `.github/copilot-instructions.md` file is added later, ensure it names `docs/api-reference.md` as canonical.

## Open questions

- No frontend spec contradiction was found. The current frontend resolution is consistent with the requested canonical path.
- The backend copy of `docs/api.md` is not read or changed by this task.

## Changes needed outside frontend

- None. Backend copy refresh remains a manual command in `docs/DEVELOPMENT.md`.
