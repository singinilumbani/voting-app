# FIX-UI-B1 — Invitation status contract

- Date: 2026-12-16
- Goal: Standardize the host invitation-status response so counts are nested numeric values and `queuePending` is a boolean.
- Files changed:
  - `src/services/invitation.service.ts`
  - `src/services/invitation.service.test.ts`
  - `src/controllers/invitation.controller.test.ts`
  - `docs/api.md`
  - `docs/implementation-log/FIX-UI-B1-invitations-status-contract.md`
- Contract: `counts` contains numeric `total`, `notSent`, `queued`, `sent`, and `failed`; `queuePending` is `counts.queued > 0`; `estimatedDailyCapacity` is the remaining daily capacity across enabled provider keys. The invitation dispatch POST response is unchanged.
- Commands run:
  - `pnpm exec vitest run src/services/invitation.service.test.ts src/controllers/invitation.controller.test.ts`
  - `pnpm typecheck`
  - `pnpm lint`
  - `pnpm test`
- Test results: Focused tests passed (2 files, 5 tests); typecheck and lint passed; full suite passed (29 files, 157 tests).
- Route inventory: No `docs/route-inventory.json`, `docs/route-inventory.md`, or `routes:list` package script exists, so no generated inventory was refreshed.
