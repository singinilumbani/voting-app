# FIX-B1: Account Lifecycle

Date: 2026-12-12

## Goal

Resolve temporary-account purge timing, warning/deletion anchoring, lifecycle session/token settings, password policy, and account deletion completeness.

## Findings

- The old implementation set temporary purge_at from signup/tier change instead of election conclusion.
- Station close and cancellation did not recompute the owning host purge date.
- Session TTL, verification TTL and reset TTL were hard-coded.
- Password validation allowed up to 256 characters instead of the resolved 128 maximum.
- Account deletion was transactional but needed explicit email-job deletion and lifecycle recomputation support.

## Files created

- `src/services/account-lifecycle.ts`
- `src/services/account-lifecycle.test.ts`
- `docs/implementation-log/FIX-B1-account-lifecycle.md`

## Files changed

- `src/config/env.ts`
- `src/config/env.test.ts`
- `src/shared/constants.ts`
- `src/controllers/host-auth.controller.ts`
- `src/services/host-auth.service.ts`
- `src/services/host-auth.repository.ts`
- `src/repositories/host-auth.repository.ts`
- `src/services/station.repository.ts`
- `src/repositories/station.repository.ts`
- `src/services/station.service.ts`
- `src/modules/jobs/jobs.types.ts`
- `src/modules/jobs/jobs.ts`
- `src/modules/jobs/jobs.repository.ts`
- `src/modules/jobs/runner.ts`
- `src/services/host-auth.service.test.ts`
- `.env.example`
- `.dev.vars.example`
- `wrangler.toml`
- `docs/DEPLOYMENT.md`
- `docs/security-checklist.md`

## Decisions and deviations

- `computePurgeAt(account, stations, options, now)` is the single purge calculation.
- Long-term accounts always return null.
- Active DRAFT/OPEN stations return null.
- Concluded station sets return latest conclusion time plus `RETENTION_DAYS`.
- No launched stations use last login or created anchor plus `ABANDONED_ACCOUNT_DAYS`.
- Downgrading to temporary never sets purge_at earlier than now plus `RETENTION_DAYS`.
- Warning/deletion jobs continue to read `purge_at`.
- Typed account deletion confirmation remains `DELETE`.
- Password constants are exported at 12-128; environment bounds are configurable and validated.
- Generic HTTP 409 duplicate signup conflict remains the accepted beta behavior.

## Commands run

- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`

## Test results

- `pnpm typecheck`: passed
- `pnpm lint`: passed
- `pnpm test`: 21 test files passed, 120 tests passed after the lifecycle fixture fix

## Manual steps

- Set `ABANDONED_ACCOUNT_DAYS`, `SESSION_TTL_DAYS`, `EMAIL_VERIFICATION_TTL_HOURS`, `PASSWORD_RESET_TTL_HOURS`, `PASSWORD_MIN_LENGTH` and `PASSWORD_MAX_LENGTH` if defaults should change.
- Verify account deletion against a staging database, including `cast_votes`, roster, devices, email jobs and station-owned assets.
- Re-run migrations if a schema migration is introduced for lifecycle fields.

## Open questions

- Whether station DRAFT cancellation sets a conclusion time through `closed_at`; this implementation uses the existing station `closedAt` field.
- Whether abandoned temporary accounts should use last-login exactly or createdAt fallback; the implementation uses last-login when available and createdAt when absent.
