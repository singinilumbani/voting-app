# FIX-F6: Proxy convention and shared-secret header

- Date: 2026-12-13
- Goal: migrate the deprecated Next.js middleware convention to `proxy.ts`, add the optional server-only shared-secret header to API rewrites, and prove it does not leak into static bundles.

## Findings

- `docs/verification/proxy-headers.md` confirmed that Next.js 16.4.5 supports request-header injection on external rewrites.
- `src/middleware.ts` was valid but deprecated; Next.js expects `src/proxy.ts` with a named `proxy` export.
- The current host guard checks only `host_session` presence and never calls the API.
- `API_PROXY_SECRET` was not validated or available to server-only proxy code.
- Browser API requests use `next.config.ts` rewrites; server API fetches bypass those rewrites.

## Files created

- `src/proxy.ts`
- `src/proxy.test.ts`
- `src/lib/server-env.ts`
- `src/lib/api/server.test.ts`
- `scripts/check-static-secret.mjs`
- `docs/implementation-log/FIX-F6-proxy-and-secret.md`

## Files removed

- `src/middleware.ts`
- `src/middleware.test.ts`

## Files changed

- `next.config.ts`
- `src/lib/env.ts`
- `src/lib/api/server.ts`
- `package.json`
- `ci/github-workflows/frontend-ci.yml`
- `docs/DEVELOPMENT.md`
- `docs/DEPLOYMENT.md`
- `docs/Frontend_ambiguities.md`

## Decisions and deviations

- Kept `next.config.ts` external rewrites and used `NextResponse.next({ request: { headers } })` in `src/proxy.ts`.
- API requests receive `x-proxy-secret` only when `API_PROXY_SECRET` is configured.
- Missing `API_PROXY_SECRET` sends no header and emits one warning; the backend falls back to default behavior.
- Server-side API fetches add the same header because they bypass the Next proxy matcher.
- `API_PROXY_SECRET` lives only in server environment validation and server-only modules.
- Static bundle checking scans `.next/static` for `API_PROXY_SECRET` and `x-proxy-secret`.
- The host guard behavior remains identical: invalid station tabs rewrite to the 404 shell; host routes redirect without `host_session`, and pass through with it.

## Tests

- Proxy matcher includes `/api/v1/:path*` and `/host/:path*`.
- API requests receive the internal request-header override for `x-proxy-secret`.
- Host routes do not receive the secret.
- Missing secret omits the header and warns once.
- Server API fetch forwards the secret and cookie.
- Static bundle check verifies the secret name/header name are absent from `.next/static`.

## Commands run

- `git branch --show-current`
- `git mv src/middleware.ts src/proxy.ts`
- `git mv src/middleware.test.ts src/proxy.test.ts`
- `pnpm exec vitest run src/proxy.test.ts src/lib/api/server.test.ts src/lib/api/client.test.ts`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- `pnpm check:tokens`
- `pnpm check:i18n`
- `pnpm check:docs`
- `pnpm build`
- `pnpm check:static-secret`
- `git status --short`

## Test results

- Targeted proxy/server tests: passed.
- `pnpm typecheck`: passed.
- `pnpm lint`: passed.
- `pnpm test`: passed, 45 test files and 186 tests.
- `pnpm check:tokens`: passed.
- `pnpm check:i18n`: passed, 605 keys checked.
- `pnpm check:docs`: passed, 22 Markdown files checked.
- `pnpm build`: passed.
- `pnpm check:static-secret`: passed after the production build.

## Manual steps

- Generate a random 32-byte shared secret outside the frontend.
- Set `API_PROXY_SECRET` to that value in the frontend server environment.
- Set `PROXY_SHARED_SECRET` to the same value on the Worker.
- Deploy and verify correct, missing, and wrong-secret behavior against the Worker.
- Verify login/logout `Set-Cookie` passthrough and visitor-IP trust in the deployed environment.

## Open questions

- The exact deployed Vercel/Worker forwarded-IP header remains unverified until the manual deployment test is run.

## Changes needed outside frontend

- Worker: add `PROXY_SHARED_SECRET`.
- Worker: validate `x-proxy-secret` before trusting forwarded visitor-IP headers.
- Worker: document the authoritative visitor-IP header and rejection behavior.

## Spec contradictions

- None found. The proxy convention migration and optional shared-secret header are frontend infrastructure changes; no user-facing screen behavior changed.
