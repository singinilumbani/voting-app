# FIX-B2: Password Hashing

Date: 2026-12-12

## Goal

Resolve password hashing ambiguity by setting the beta and target/max iteration values, preserving stored-iteration verification, and upgrading successful logins below the configured value.

## Findings

- The timing report established 5,000 as the beta-safe local free-plan default and 600,000 as the OWASP target.
- Verification already parsed iteration counts from the stored password format.
- No login rehash existed before this fix.
- The existing local `.env.local` value of 100,000 is now above the default free-plan max and must be lowered or paired with an explicitly raised max.

## Files created

- `docs/implementation-log/FIX-B2-password-hashing.md`

## Files changed

- `src/config/env.ts`
- `src/config/env.test.ts`
- `src/services/password-hasher.ts`
- `src/services/host-auth.service.ts`
- `src/services/host-auth.service.test.ts`
- `src/db/test-helpers.ts`
- `.env.example`
- `.dev.vars.example`
- `wrangler.toml`
- `docs/DEPLOYMENT.md`
- `docs/security-checklist.md`

## Decisions and deviations

- `PASSWORD_HASH_ITERATIONS` default: 5,000 for new hashes.
- `PASSWORD_HASH_TARGET_ITERATIONS` default: 600,000.
- `PASSWORD_HASH_MAX_ITERATIONS` default: 5,000.
- Stored format remains `pbkdf2-sha256$iterations$salt$hash`.
- Verification always parses and uses stored iterations.
- Successful login rehashes once when stored iterations are lower than the effective configured target.
- Rehash update failure is silently ignored.
- A stored value at or above the max is not downgraded or upgraded.

## Commands run

- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`

## Test results

- `pnpm typecheck`: passed
- `pnpm lint`: passed
- `pnpm test`: 21 test files passed, 124 tests passed

## Manual steps

- Review local `.env.local` and set `PASSWORD_HASH_ITERATIONS` within `PASSWORD_HASH_MAX_ITERATIONS`.
- Move to a paid Workers plan before raising the beta iteration count toward 600,000.
- Verify staging Worker CPU after any iteration increase.

## Open questions

- Whether 600,000 can be reached only after deployed Workers CPU measurement and paid-plan provisioning.
