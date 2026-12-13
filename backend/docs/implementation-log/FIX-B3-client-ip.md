# FIX-B3: Client IP Resolver

Date: 2026-12-12

## Goal

Implement a single trusted-proxy client IP resolver for Cloudflare, Vercel and direct/socket modes, and remove direct controller/header IP derivation.

## Findings

- `docs/verification/forwarded-ip.md` found that all controller IP values came from Express `request.ip` and no explicit forwarded-header parser existed.
- `trust proxy=false` remained implicit.
- Vercel rewrites are reverse-proxy traffic and require authenticated forwarding-header trust.

## Files created

- `src/core/client-ip.ts`
- `src/core/client-ip.test.ts`
- `src/middleware/client-ip.ts`
- `docs/implementation-log/FIX-B3-client-ip.md`

## Files changed

- `src/config/env.ts`
- `src/config/env.test.ts`
- `src/core/express-locals.d.ts`
- `src/app.ts`
- `src/controllers/host-auth.controller.ts`
- `src/controllers/voting.controller.ts`
- `.env.example`
- `.dev.vars.example`
- `wrangler.toml`
- `docs/DEPLOYMENT.md`
- `docs/security-checklist.md`

## Decisions and deviations

- `TRUSTED_PROXY` defaults to `cloudflare` in production and local configuration handling.
- `cloudflare` and `none` ignore `X-Forwarded-For`.
- `none` uses the socket address.
- `vercel` requires a valid shared secret of at least 32 characters and checks `x-proxy-secret`.
- Vercel mode validates the first XFF value and IPv4/IPv6 syntax.
- Invalid or missing data falls back to `CF-Connecting-IP`, socket, or `unknown`.

## Frontend follow-up

Frontend prompt FF6 must add `x-proxy-secret` to Vercel rewrite requests from a server-only environment variable and strip client-supplied copies.

## Commands run

- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`

## Test results
- `pnpm typecheck`: passed
- `pnpm lint`: passed
- `pnpm test`: 23 test files passed, 134 tests passed
