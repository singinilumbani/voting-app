# FIX-B5: Voting, Results and Analytics Contract

Date: 2026-12-12

## Goal

Unify public and host leaderboard tie/leader rules, abstain percentages, Restricted waitMinutes params, audit paging and message-key catalog completeness.

## Files created

- `src/shared/analytics-leaderboard.ts`
- `src/shared/analytics-leaderboard.test.ts`
- `src/shared/message-key-catalog.test.ts`
- `scripts/list-message-keys.mjs`
- `docs/implementation-log/FIX-B5-voting-results-contract.md`

## Files changed

- `src/services/analytics.service.ts`
- `src/services/analytics.repository.ts`
- `src/services/voting.service.ts`
- `src/repositories/analytics.repository.ts`
- `src/controllers/analytics.controller.ts`
- `src/shared/index.ts`
- `src/shared/messages.ts`
- `src/shared/crypto?` no change
- `src/controllers/voting.controller.ts`
- `package.json`
- `docs/api.md`
- `docs/error-keys.md`

## Decisions and deviations

- Shared helper produces `isLeader` and `isTie`.
- Tie rule is two or more candidates at a top count above zero.
- Abstain count and percent are included per category.
- Locked-voter parameter is canonical `waitMinutes`.
- Audit supports `limit` and `before`; default limit remains 500.
- Results access tokens remain station-lifecycle-valid with no new expiry.
- `cast_votes` remains without a ballot-group ID.

## Commands run

- `pnpm keys:list`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`

## Test results

- `pnpm keys:list`: 97 catalog keys, 97 thrown keys, 0 missing
- `pnpm typecheck`: passed
- `pnpm lint`: passed
- `pnpm test`: 26 test files, 144 tests passed

## Manual steps

- Verify public result rendering uses the shared tie/leader fields.
- Verify audit clients use `before` ISO timestamps from `nextBefore`.
- Keep results access tokens valid until archive/purge.

## Open questions

- None beyond production-only provider and deployed-worker verification.
