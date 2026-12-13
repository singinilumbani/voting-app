# Backend documentation

This directory contains the current backend contract, deployment guidance, security decisions, specification reconciliation, verification reports and implementation history.

## Current contract and operations

- [api.md](./api.md) — current HTTP endpoints, authentication, request/response shapes and removed endpoints.
- [DEPLOYMENT.md](./DEPLOYMENT.md) — complete environment variable matrix, secrets, provider setup and deployment checks.
- [security-checklist.md](./security-checklist.md) — implemented security controls, limits, privacy rules and operational boundaries.
- [error-keys.md](./error-keys.md) — generated message-key catalog with HTTP status, endpoints and params.
- [DEVELOPMENT.md](./DEVELOPMENT.md) — install, run, build, typecheck, lint, test and format commands.

## Ambiguity and specification reconciliation

- [Backend_ambiguities.md](./Backend_ambiguities.md) — ambiguity register with Status and Resolution columns.
- [ambiguities-resolved.md](./ambiguities-resolved.md) — resolution map, implementation files and proof tests, plus the owner-action checklist.
- [spec-discrepancies.md](./spec-discrepancies.md) — v3 copy discrepancies and suggested final-state wording.
- [project-specification.md](./project-specification.md) — retained v3 copy; it is not edited by reconciliation.
- [spec-sync/v4-delta.md](./spec-sync/v4-delta.md) — authoritative v4 delta for sync decisions.

## Evidence and history

- [verification/](./verification/) — targeted runtime, hash, proxy, database and load-test reports.
- [implementation-log/](./implementation-log/) — module, sync and FIX implementation records.
- [build-prompts/](./build-prompts/) — historical and current build prompts.
- [runtime-spike.md](./runtime-spike.md) — Express compatibility check in Node and Wrangler's local Workers runtime.
- [legacy-audit.md](./legacy-audit.md) — read-only inventory and gap analysis of the original applications.
