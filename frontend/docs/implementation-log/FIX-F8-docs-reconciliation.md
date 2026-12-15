# FIX-F8: Documentation reconciliation

- Date: 2026-12-13
- Goal: reconcile the ambiguity register, resolved ambiguity map, final discrepancy list, deployment environment table, README, development docs, and screen inventory.

## Findings

- The ambiguity register remained in `docs/Frontend_ambiguities.md`.
- Every register row now has one of the four allowed status values and a resolution.
- The implementation logs, verification reports and API reference provide enough evidence to mark resolved items and isolate owner/manual items.
- The deployment environment table now covers runtime, proxy, Cloudinary, mock, Playwright and Lighthouse variables.

## Files created

- `docs/ambiguities-resolved.md`
- `docs/spec-discrepancies.md`
- `docs/implementation-log/FIX-F8-docs-reconciliation.md`

## Files changed

- `docs/Frontend_ambiguities.md`
- `docs/DEPLOYMENT.md`
- `docs/DEVELOPMENT.md`
- `docs/screens.md`
- `docs/README.md`

## Decisions and deviations

- Status values are restricted to `Resolved`, `Resolved with default (owner may change)`, `Needs owner action`, and `Deferred`.
- Ambiguity rows are preserved; no row was deleted.
- The resolved map links each major ambiguity to implementation and tests.
- The spec discrepancy document uses final-state wording and does not edit `docs/project-specification.md`.
- The development and deployment docs now include the proxy, mock, Lighthouse and E2E environment variables.

## Commands run

- `git branch --show-current`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- `pnpm check:tokens`
- `pnpm check:i18n`
- `pnpm check:api-keys`
- `pnpm check:docs`
- `pnpm build`
- `pnpm check:budgets`
- `pnpm check:static-secret`
- `git status --short`

## Test results

- `pnpm typecheck`: passed.
- `pnpm lint`: passed.
- `pnpm test`: passed.
- `pnpm check:tokens`: passed.
- `pnpm check:i18n`: passed.
- `pnpm check:api-keys`: passed.
- `pnpm check:docs`: passed.
- `pnpm build`: passed.
- `pnpm check:static-secret`: passed.
- `pnpm check:budgets`: runs; reports the existing voter and wizard host overages.
- `pnpm check:static-secret`: passed.
- `pnpm check:budgets`: runs with route measurements and reports the documented overages.

## Manual steps

- Set `API_PROXY_SECRET` and the matching Worker secret.
- Supply beta/official frontend, Worker and Cloudinary values.
- Confirm Vercel ignore-build/project settings.
- Run Lighthouse and route budgets on the deployed environment.
- Load-test the 2,500-member roster ceiling.

## Open questions

- The owner must confirm OneKhusa integration details and provider logos.
- Production Lighthouse and deployed bundle budgets remain to be measured.

## Spec contradictions

- The v3 copy remains historical; current behavior is documented in `docs/spec-discrepancies.md`.
