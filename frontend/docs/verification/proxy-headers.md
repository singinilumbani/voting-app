# API proxy header and forwarded-IP verification

- Date: 2026-12-13
- Scope: read-only frontend verification. No application code was changed.
- Workspace: frontend application only.
- Branch checked: `fix/ambiguity-fixes`.

## What was checked

- Read `next.config.ts`, `src/middleware.ts`, `src/lib/api/client.ts`, `src/lib/api/server.ts`, `src/lib/env.ts`, `src/middleware.test.ts`, `src/lib/api/client.test.ts`, and the relevant API clients.
- Searched `src/`, `docs/`, `.env`, `.env.local`, and CI for API proxy, cookie, header, and environment handling.
- Checked the installed `next@16.4.5` package and its bundled documentation.
- Checked the official Next.js documentation reachable from the web for the Proxy convention, request-header forwarding, and rewrites.
- Read the available frontend deployment/proxy logs, including `docs/implementation-log/F15-ci-and-deployment.md`.
- Read only the frontend-side evidence. The backend report `backend/docs/verification/forwarded-ip.md` was not read because the workspace root is the frontend.
- Backend recommendation supplied in this prompt: **none yet**.

## One-sentence conclusion

The frontend can add a server-only shared-secret header in proxy mode, but only a deployed Vercel/Worker test can prove that the visitor IP header survives the rewrite and that the backend can trust it.

## Current request flow

### Browser API requests in proxy mode

1. `apiFetch()` calls `fetch()` with a relative path such as `/api/v1/host/auth/login` (`src/lib/api/client.ts:115-140`).
2. `getApiBaseUrl()` returns `window.location.origin` in proxy mode (`src/lib/api/client.ts:39-44`).
3. `apiFetch()` sets `credentials: "include"` (`src/lib/api/client.ts:134-140`). This makes browser cookies eligible for the same-origin request.
4. The browser sends the request to the frontend origin, not directly to the Worker.
5. `next.config.ts` rewrites `/api/v1/:path*` to `${API_PROXY_TARGET}/api/v1/:path*` when `NEXT_PUBLIC_API_MODE=proxy` (`next.config.ts:48-62`).
6. The external rewrite forwards the request through Next.js/Vercel to the configured Worker target. The frontend does not explicitly copy or filter headers in this rewrite.

Current header behavior:

- Browser-provided request headers, including cookies, are sent to the frontend origin.
- The rewrite does not explicitly add, remove or replace headers.
- `apiFetch()` adds `Content-Type: application/json` for JSON bodies and preserves caller-provided headers such as `Authorization` (`src/lib/api/client.ts:124-139`).
- `credentials: "include"` is the browser-side cookie behavior. It does not create a cookie in frontend code.
- `Set-Cookie` from the backend is not rewritten or removed by frontend code. The available deployment log says pass-through is delegated to Next.js/Vercel (`docs/implementation-log/F15-ci-and-deployment.md:35-44`).

### Browser API requests in direct mode

In direct mode, `getApiBaseUrl()` returns `NEXT_PUBLIC_API_URL` (`src/lib/api/client.ts:39-44`). The browser calls the backend origin directly and the Next rewrite is disabled. A server-only `API_PROXY_SECRET` cannot be added to this browser request without exposing it to the browser. Direct mode therefore cannot use a server-only shared-secret trust model.

### Server Component/API requests

`serverApiFetch()` and `serverApiFetchText()`:

- Resolve `API_PROXY_TARGET` in proxy mode or `NEXT_PUBLIC_API_URL` in direct mode (`src/lib/api/server.ts:12-21`).
- Read the incoming `cookie` header with `next/headers` and copy only that cookie header to the outbound request (`src/lib/api/server.ts:23-31`, `54-62`).
- Call `apiFetchWithBase()`/`apiFetchText()` with the target origin (`src/lib/api/server.ts:33-51`, `64-75`).

This server fetch bypasses `src/middleware.ts`, `next.config.ts` rewrites and a future `src/proxy.ts` matcher. It does not currently add `x-proxy-secret`, `x-forwarded-for`, or a visitor-IP header. The backend sees the Next server/Vercel function as the outbound caller, with platform-added network headers possibly present.

## What the backend sees as the caller

### Source-evidenced

- Browser proxy-mode requests reach the Worker through Next's external rewrite. The Worker therefore sees a Next/Vercel network hop as the caller, not the browser's direct socket.
- The frontend does not manually set `x-forwarded-for` or `x-real-ip`.
- The server API fetch copies the incoming `cookie` header only. It does not copy the browser IP or all request headers.
- The current frontend has no shared-secret header.

### Not proven by source

The exact backend-visible values of `x-forwarded-for`, `x-real-ip`, `cf-connecting-ip`, `host`, `user-agent`, the original client IP and the network source address depend on the deployed Vercel/Next/Worker chain. These values are **UNVERIFIED** until deployment tests are run.

The current frontend deployment log also says live cookie and rewrite verification was not performed against a real beta Worker (`docs/implementation-log/F15-ci-and-deployment.md:42-44`, `60-65`).

## Installed Next.js and documentation

### Installed version

- `package.json` declares `next: 16.4.5`.
- `node_modules/next/package.json` reports version `16.4.5`.

### Middleware convention

- The installed `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md` says `middleware` is deprecated and renamed to `proxy`.
- The installed `middleware.md` says the same and directs users to `proxy.ts`.
- The current frontend still uses `src/middleware.ts` and exports `middleware`. This is valid in Next 16.4.5 but deprecated.
- The F2 implementation log also records that Next 16.4.5 builds `src/middleware.ts` as Proxy but warns to migrate (`docs/implementation-log/F2-infrastructure.md:39-43`).

**Result:** current name is `proxy.ts`; `middleware.ts` is deprecated.

### Request headers on a rewrite

The installed Next 16.4.5 API type for `NextResponse.rewrite()` accepts `MiddlewareResponseInit`, whose `request.headers` can override request headers:

- `node_modules/next/dist/server/web/spec-extension/response.d.ts:20-39`
- `node_modules/next/dist/server/web/spec-extension/response.js:24-37`, `108-115`

The installed Proxy API documentation says `NextResponse` can:

- set request headers for API Routes, `getServerSideProps`, and rewrite destinations;
- set request headers with `NextResponse.next({ request: { headers } })`.

Evidence:

- `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md:210-213`
- `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md:418-465`
- `node_modules/next/dist/docs/01-app/02-guides/backend-for-frontend.md:774-779`

The official Next.js web documentation currently says the same: `middleware` is deprecated, `proxy` is the current convention, and `NextResponse.next({ request: { headers } })` forwards modified headers upstream without exposing them to the client.

**Result:** for Next 16.4.5, adding request headers to a rewrite destination is supported by the library API and bundled docs. The direct external rewrite form is:

```ts
NextResponse.rewrite(destination, {
  request: { headers: requestHeaders },
});
```

The installed type and docs verify this API. They do not prove the exact Vercel runtime behavior.

### Vercel

The official Next.js docs do not explicitly prove the Vercel-specific header/forwarded-IP behavior for this application. The installed Proxy deployment table says Proxy supports Node.js servers, Docker and adapters with platform-specific behavior, but it does not provide a Vercel-specific end-to-end test.

**Result:** Vercel behavior for external rewrite header propagation and forwarded-IP preservation is **UNVERIFIED**. A deployed test is required.

## Backend recommendation

The prompt supplied **none yet**. No backend report was read. The frontend therefore cannot verify or align to a backend recommendation beyond the requested design.

The frontend-side design should assume:

- The backend will validate `x-proxy-secret` before trusting visitor-IP headers.
- The backend will not trust `x-forwarded-for` from a request whose secret is absent or wrong.
- The backend will define which visitor-IP header is authoritative.

Those backend trust rules remain **UNVERIFIED** until the backend recommendation is supplied.

## Recommended design

Use a server-only `API_PROXY_SECRET` in proxy mode. The frontend proxy adds `x-proxy-secret` to every browser `/api/v1/*` request. The Worker compares it to its own `PROXY_SHARED_SECRET`.

Do not:

- add `API_PROXY_SECRET` to `publicEnvSchema`;
- expose the secret through `NEXT_PUBLIC_*`;
- put the secret in browser code, client components or client environment variables;
- print or log the secret;
- accept a browser-supplied `x-proxy-secret` as the authoritative value;
- use direct mode for a secret-trusted backend flow.

### File-by-file implementation plan

| File | Exact change |
|---|---|
| `src/proxy.ts` | Create by migrating `src/middleware.ts`. Export `proxy`. Add an API branch before host-route auth. Clone `request.headers`, set `x-proxy-secret` from server-only `getServerEnv().API_PROXY_SECRET`, and return `NextResponse.rewrite` to the external Worker with `{ request: { headers } }`, or use `NextResponse.next({ request: { headers } })` if the existing `next.config.ts` rewrite is retained. Add `/api/v1/:path*` to the matcher alongside `/host/:path*`. |
| `src/middleware.ts` | Delete after `src/proxy.ts` is in place. Do not keep two convention files. |
| `src/lib/env.ts` | Add `API_PROXY_SECRET` only to `serverEnvSchema`, read `process.env.API_PROXY_SECRET`, and require it when `NEXT_PUBLIC_API_MODE=proxy`. Do not add it to `publicEnvSchema` or `getPublicEnv()`. |
| `next.config.ts` | Prefer removing the `rewrites()` API rewrite if `src/proxy.ts` performs the external `NextResponse.rewrite`. If retaining `next.config.ts` rewrites, keep it and use `NextResponse.next({ request: { headers } })`; verify this propagation in deployment. |
| `src/lib/api/server.ts` | Add `x-proxy-secret` to direct server-side `serverApiFetch()` and `serverApiFetchText()` requests too. These requests bypass `src/proxy.ts`, so they otherwise cannot satisfy “every `/api/v1/*` request.” Preserve the existing cookie forwarding. |
| `src/lib/api/client.ts` | No secret change. Keep `credentials: "include"` and existing caller headers. Add a test that browser API requests do not contain a server secret. |
| `src/proxy.test.ts` | Replace `src/middleware.test.ts`. Test: API path receives the secret upstream; host cookie/header values remain; response headers do not expose `x-proxy-secret`; host redirect and session-cookie behavior remain unchanged; missing secret fails explicitly. |
| `src/lib/api/server.test.ts` | Add a test for server fetch: secret and cookie headers are sent to the Worker, and the secret is not logged or returned. |
| `src/lib/api/client.test.ts` | Extend the credentials test to prove no `x-proxy-secret` is added by browser client code. |
| `docs/DEVELOPMENT.md` | Document server-only `API_PROXY_SECRET` setup for proxy mode and the local test secret name. Do not include a real value. |
| `docs/DEPLOYMENT.md` | Add `API_PROXY_SECRET` as a server-only Vercel environment variable and state that it must match the Worker’s `PROXY_SHARED_SECRET`. |
| `ci/github-workflows/frontend-ci.yml` | Add a non-secret test placeholder only if CI build validation requires it. Do not use a real secret. |

### Header and IP trust rules

The proxy should:

1. Read `API_PROXY_SECRET` only from server environment handling.
2. Clone the incoming request headers.
3. Set `x-proxy-secret` to the server value.
4. Preserve the browser cookie and necessary request headers.
5. Forward the modified request headers upstream.
6. Never put the secret in response headers or logs.

The backend should:

- validate `x-proxy-secret`;
- use a visitor-IP header only when the secret is valid;
- define the authoritative visitor-IP header;
- reject or ignore untrusted forwarded-IP values when the secret is absent or wrong.

The frontend cannot prove the authoritative visitor-IP header or backend trust behavior.

## Tests to add or update

1. Proxy API path:
   - request path `/api/v1/health`;
   - dummy server secret from test environment;
   - response contains the internal request-header override for `x-proxy-secret`;
   - response does not expose `x-proxy-secret` as a public response header.
2. Proxy API path:
   - incoming `cookie`, `authorization`, and `content-type` values remain available upstream.
3. Proxy host path:
   - existing redirect-without-cookie and allow-with-cookie behavior remains unchanged.
4. Server API fetch:
   - outgoing request contains `x-proxy-secret` and the incoming cookie.
   - secret is not present in the returned data or logs.
5. Environment:
   - proxy mode requires `API_PROXY_SECRET`;
   - direct mode does not expose or require it in `getPublicEnv()`.
6. Browser client:
   - credentials remain `include`;
   - browser client never adds `x-proxy-secret`.
7. Deployed end-to-end:
   - backend receives the secret;
   - backend receives the visitor IP in the header it expects;
   - wrong/missing secret is rejected;
   - login `Set-Cookie` survives the external rewrite.

## What only a deployed environment can prove

A deployed Vercel/Worker test is required to prove:

- the external rewrite forwards `x-proxy-secret` to the Worker;
- the Worker receives the visitor IP in the expected header;
- Vercel/Next does not strip or overwrite the header;
- wrong/missing secrets are rejected by the backend;
- `Set-Cookie` survives the rewrite and is visible to the browser;
- host-session cookies continue to work across login/logout;
- direct server fetches and browser proxy requests both carry the secret;
- the secret is not present in browser-visible response headers or logs.

Local unit tests can prove the frontend constructs the header, but cannot prove the deployed network chain.

## Manual steps

- Generate the shared secret outside the frontend and keep it private.
- Set `API_PROXY_SECRET` in the frontend server environment, with the same value as the Worker’s `PROXY_SHARED_SECRET`.
- Do not put the secret in `NEXT_PUBLIC_*`, `.env` committed files, browser code or logs.
- Configure the Worker to validate `x-proxy-secret` and define the trusted visitor-IP header.
- Deploy the frontend and Worker, then test a protected API request with:
  - correct secret;
  - missing secret;
  - wrong secret;
  - login/logout cookies;
  - a known client IP.
- Confirm the browser cannot read the secret.

## Command evidence

Read-only commands/results with secrets removed:

- `git branch --show-current` -> `fix/ambiguity-fixes`
- `git status --short` before report creation -> `?? docs/verification/`
- `git status --short --untracked-files=all` after report creation -> existing `docs/verification/payments-legacy-inventory.md` plus this report
- A status-path check confirmed no path starts with `../`.
- `node_modules/next/package.json` -> `version: 16.4.5`
- The installed Next docs reported `middleware` deprecated and `proxy` current.
- Official Next.js web docs were reachable and confirmed the Proxy convention and upstream request-header behavior.

## Changes needed outside frontend

- Worker: add `PROXY_SHARED_SECRET` server configuration.
- Worker: validate `x-proxy-secret` before trusting visitor-IP headers.
- Worker/backend: document the authoritative visitor-IP header and rejection behavior.
- Backend: supply the forwarded-IP recommendation to replace the current `none yet` placeholder.
- No backend file was read or changed.

## Recommended next action

Implement the server-only secret in `src/proxy.ts` and `src/lib/api/server.ts`, migrate `src/middleware.ts` to `src/proxy.ts`, and add the tests listed above. Then run a deployed Vercel/Worker end-to-end check before relying on forwarded-IP trust.
