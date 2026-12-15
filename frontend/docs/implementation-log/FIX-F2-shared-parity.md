# FIX-F2: Shared utility parity

- Date: 2026-12-13
- Goal: reconcile frontend shared utilities with the available contract vectors and report source-level parity that cannot be proven without the backend snapshot.

## Findings

- `docs/reference/backend-shared/` is unavailable, so backend source-level parity cannot be proved.
- `docs/verification/parity.md` was read and its source-limitation finding was confirmed.
- The current token, crypto, and roster vector suites pass.
- No phone module or `docs/test-vectors/phone-normalizer.json` remains.
- The only phone leftovers in `src/lib/shared` were unused Malawi country/prefix constants; they were removed.
- The current shared module has no messages module, so messages parity cannot be assessed without the backend snapshot.

## Files created

- `docs/implementation-log/FIX-F2-shared-parity.md`

## Files changed

- `src/lib/shared/constants.ts`
- `src/lib/shared.test.ts`
- `src/lib/shared/roster.test.ts`
- `docs/shared-sync.md`

## Decisions and deviations

- The backend copy always wins, but it was unavailable. No backend source was guessed or reconstructed.
- Existing vector files were not edited.
- Added focused tests for token formatting/schema, malformed password-hash cases, control-character/formula normalization, 100-character field limits, and practical-email edge cases.
- Existing `RosterImportStep.test.tsx` already covers duplicate-email detection and editing; no duplicate helper was moved or reimplemented.
- No phone code or phone test was added.
- The shared-sync procedure now names the backend copy and vector refresh commands, requires the backend copy to win, and records that vectors are the contract.

## Test coverage not represented by vectors

- Token formatting and normalized-result schema.
- Malformed password-hash iterations, empty salt, and extra fields.
- Roster control-character removal.
- Exact 100-character name limit versus 101 characters.
- Practical email syntax for repeated dots and missing domain labels.
- Duplicate handling remains covered by `RosterImportStep.test.tsx`, not by the shared vector.

## Commands run

- `git branch --show-current`
- `pnpm exec vitest run src/lib/shared.test.ts src/lib/shared/roster.test.ts`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- `pnpm check:tokens`
- `pnpm check:i18n`
- `pnpm check:docs`
- `pnpm build`
- `git status --short`

## Test results

- Shared vector tests: passed.
- `pnpm typecheck`: passed.
- `pnpm lint`: passed.
- `pnpm test`: passed, 42 test files and 174 tests.
- `pnpm check:tokens`: passed.
- `pnpm check:i18n`: passed, 600 keys checked.
- `pnpm check:docs`: passed.
- `pnpm build`: passed. Next.js emitted the existing `middleware` convention deprecation warning.

## Manual steps

- Supply `docs/reference/backend-shared/` from the backend source.
- Re-run source-level comparison with the backend copy as the winner.
- Confirm whether the backend shared module includes a messages module and whether it has additional exported names or behaviors not represented by the current vectors.

## Open questions

- Exact backend source parity remains unverified without `docs/reference/backend-shared/`.
- The backend's messages module, if present, cannot be compared in this frontend workspace.

## Changes needed outside frontend

- Manual copy: `backend/src/shared` -> `docs/reference/backend-shared`.
- Backend source review: confirm names, signatures, constants, regular expressions, messages, and roster behavior.
