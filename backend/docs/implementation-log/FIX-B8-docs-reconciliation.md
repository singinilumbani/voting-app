# FIX-B8: Documentation Reconciliation

Date: 2026-12-13

## Goal

Reconcile backend documentation with the decisions implemented by FIX-B1 to
FIX-B7 and SYNC-B1 to SYNC-B6, create a resolved-ambiguity register, and record
v3 specification discrepancies without editing the retained specification copy.

## Findings

- The ambiguity register contained old unresolved wording and lacked Status and
  Resolution columns for every row.
- The deployment guide had duplicate/incomplete environment-variable entries.
- The API reference omitted the exact account-deletion confirmation body and
  public share-link path.
- The security checklist did not state all current limit and privacy boundaries.
- The retained v3 specification copy contains many v4 contradictions that
  must remain visible for owner reconciliation.
- The message-key catalog was already complete; `pnpm keys:list` regenerated
  `docs/error-keys.md` with 98 catalog keys, 98 thrown keys and no missing keys.

## Files created

- `docs/ambiguities-resolved.md`
- `docs/spec-discrepancies.md`
- `docs/implementation-log/FIX-B8-docs-reconciliation.md`

## Files changed

- `docs/Backend_ambiguities.md`
- `docs/api.md`
- `docs/DEPLOYMENT.md`
- `docs/security-checklist.md`
- `docs/README.md`
- `docs/error-keys.md`

## Decisions and deviations

- Status values are limited to `Resolved`,
  `Resolved with default (owner may change)`, `Needs owner action` and
  `Deferred`.
- Every ambiguity row retains its original area, ambiguity text and current
  implementation/assumption, with Status and Resolution added.
- `docs/ambiguities-resolved.md` maps each ambiguity to implementation files
  and proof tests.
- `docs/spec-discrepancies.md` uses only desired final-state wording and does
  not edit `docs/project-specification.md`.
- The deployment matrix includes runtime, test and local-script variables,
  local/beta/official values, purpose and secret classification.
- No application code was changed.

## Commands run

- `pnpm keys:list`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`

## Test results

- `pnpm keys:list`: 98 catalog keys, 98 thrown keys, 0 missing, 0 unused
- `pnpm typecheck`: passed
- `pnpm lint`: passed
- `pnpm test`: 27 test files, 148 tests passed

## Manual steps

- Complete the owner-action checklist in `docs/ambiguities-resolved.md`.
- Choose production email provider/sender and official hosting URLs.
- Decide the paid Workers plan and 600,000-iteration work factor.
- Complete Cloudinary console setup and verify live prefix purge.
- Add the frontend `x-proxy-secret` header and strip client-supplied copies.
- Run the v4 staging load test and Node 22 deployed smoke checks.
- Run `pnpm audit` and record the advisory decision in
  `docs/verification/audit-review.md`.

## Open questions

- Exact official hosting URLs and database targets remain owner decisions.
- The OneKhusa integration pack and legal/operational legacy retention policy
  remain separate owner decisions.
- Paid-plan CPU measurement remains required before raising password hash
  iterations toward 600,000.
