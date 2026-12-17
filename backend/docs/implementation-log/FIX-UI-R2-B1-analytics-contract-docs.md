# FIX-UI-R2-B1: Analytics Contract Documentation

Date: 2026-12-17

## Goal

Document and test the complete host analytics snapshot contract for Restricted
(`CLOSED_VOTE`) and Open (`PUBLIC_POLL`) stations without changing runtime
response behavior.

## Exact snapshot shapes

Both modes return `stationId`, `stationName`, `stationMode`, `status`, `state`,
`ballotsCast`, `rosterSize`, `turnoutPercent`, `invitationCounts`,
`possibleDuplicates`, `timeRemainingSeconds`, `categories`, `abstentions`, and
`lastUpdated`.

### Open (`PUBLIC_POLL`)

- `rosterSize`: `null`
- `turnoutPercent`: `null`
- `invitationCounts`: `null`
- `ballotsCast`: `number`
- `possibleDuplicates`: `number`

### Restricted (`CLOSED_VOTE`)

- `rosterSize`: `number`, including `0` for an empty roster
- `turnoutPercent`: `number`, including `0` for an empty roster or zero cast ballots
- `invitationCounts`: an object with numeric `sent`, `queued`, `failed`, and
  `notSent` fields
- `ballotsCast`: `number`
- `possibleDuplicates`: `number`

Both modes include category `abstainCount`, `abstainPercent`, `isLeader`, and
`isTie` fields. `timeRemainingSeconds` is `number` or `null`; it never uses
`NaN` in the implemented service. `lastUpdated` is an ISO-8601 string.

The audit response contains `events`, `limit`, and `nextBefore`. It reads
station-wide roster check-in fields only and never reads or joins `cast_votes`.

## Files changed

- `docs/api.md`
- `src/services/analytics-d9-d11.test.ts`
- `docs/implementation-log/FIX-UI-R2-B1-analytics-contract-docs.md`

No runtime application code or response shape was changed.

## Commands run

- `pnpm keys:list`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- `git status --short`

## Test results

- `pnpm keys:list`: 99 catalog keys, 99 thrown keys, 0 missing, 0 unused
- `pnpm typecheck`: passed
- `pnpm lint`: passed
- `pnpm test`: 29 test files, 160 tests passed
- Open snapshots assert null Restricted-only fields and numeric counters.
- Restricted snapshots assert numeric roster/turnout/invitation fields, including
  zero-roster safe handling.
- Both modes assert category leader/tie and abstain fields.
- Audit shape and next-cursor behavior are asserted.
