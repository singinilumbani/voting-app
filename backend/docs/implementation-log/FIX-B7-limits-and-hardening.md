# FIX-B7: Limits and Hardening

Date: 2026-12-12

## Goal

Make the backend security limits explicit and configurable, keep load-test
multipliers out of production, and apply database statement timeouts to both
supported drivers.

## Findings

- Existing limits were partly hard-coded and not consistently configurable.
- The per-IP multiplier was inferred from namespace text and could scale the
  wrong host-auth bucket.
- The pg and Neon clients did not consistently apply a statement timeout.
- The message-key catalog was missing the new dispatch rate-limit key.

## Files created

- `src/db/statement-timeout.test.ts`
- `docs/implementation-log/FIX-B7-limits-and-hardening.md`

## Files changed

- `src/config/env.ts`
- `src/config/env.test.ts`
- `src/container.ts`
- `src/services/host-auth.service.ts`
- `src/services/invitation.service.ts`
- `src/services/invitation.service.test.ts`
- `src/services/email-dispatcher.test.ts`
- `src/db/node-postgres-client.ts`
- `src/db/neon-client.ts`
- `src/shared/messages.ts`
- `.dev.vars.example`
- `wrangler.toml`
- `docs/DEPLOYMENT.md`
- `docs/load-test-plan.md`
- `docs/security-checklist.md`
- `docs/api.md`
- `docs/error-keys.md`

## Decisions and deviations

- `RATE_LIMIT_IP_MULTIPLIER` is explicit at each per-IP limiter call.
- Host-auth IP and account buckets use separate limiters so only IP buckets
  scale.
- Cloudflare bindings are used only in production; non-production environments
  use the database limiter so the staging multiplier is honored.
- `DB_STATEMENT_TIMEOUT_MS` is passed to both pg and Neon pool options.
- The dispatch limit error key is `errors.dispatch.rate_limited`.

## Commands run

- `pnpm keys:list`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`

## Test results

- `pnpm keys:list`: 98 catalog keys, 98 thrown keys, 0 missing
- `pnpm typecheck`: passed
- `pnpm lint`: passed
- `pnpm test`: 27 test files, 148 tests passed

## Manual steps

- Set `RATE_LIMIT_IP_MULTIPLIER` only in staging/non-production environments.
- Keep `APP_ENV=production` with a multiplier above 1 as a startup failure.
- Configure `DB_STATEMENT_TIMEOUT_MS` for the deployed database.
- Verify Cloudflare production bindings retain the intended fixed limits.

## Open questions

- The dependency advisory audit remains outside this implementation segment.
