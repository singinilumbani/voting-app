# Forwarded IP and Trusted Proxy Verification

Date: 2026-12-12

## What I checked

- All backend uses of `request.ip`
- Host login and forgot-password IP rate-limit call sites
- Restricted and Public Poll vote-entry/submission call sites
- Express proxy configuration
- Security-header handling of `x-forwarded-proto`
- Cloudflare and Vercel proxy header documentation
- Express behind-proxy documentation
- Current logs and IP redaction
- Environment variables and proxy/trusted-header configuration

## Evidence

### Application IP derivation

The application does not read `cf-connecting-ip`, `x-real-ip`, or `x-forwarded-for` in application code.

The only IP source passed by controllers is Express `request.ip`:

- Host login: `src/controllers/host-auth.controller.ts:65`
- Host forgot-password: `src/controllers/host-auth.controller.ts:88`
- Restricted/Public Poll vote entry: `src/controllers/voting.controller.ts:36`
- Public Poll vote submission: `src/controllers/voting.controller.ts:65`
- Restricted submit IP fallback: `src/controllers/voting.controller.ts:73`
- Restricted submit: `src/controllers/voting.controller.ts:80`

The Express app never calls `app.set('trust proxy', ...)`: `src/app.ts:14-30`. Express therefore keeps its default of `trust proxy=false`. With the default, Express derives `req.ip` from the socket/remote-address chain rather than trusting `X-Forwarded-For`.

Express's own documentation states that `trust proxy=false` derives the client address from `req.socket.remoteAddress` and that `X-Forwarded-For` must not be blindly trusted. This behavior was verified from the Express documentation; the exact Cloudflare/Node adapter socket address was not deployed-testable.

The security-header middleware reads only `x-forwarded-proto` to decide whether to emit HSTS:

- `src/middleware/security-headers.ts:10`

It does not derive or normalize a client IP.

### Header precedence

Current backend precedence:

1. `request.ip` supplied by Express.
2. No explicit Cloudflare header read.
3. No explicit Vercel header read.
4. No `x-forwarded-for` parse.
5. No `x-real-ip` parse.
6. No `cf-connecting-ip` parse.

Therefore no current code precedence exists among `cf-connecting-ip`, `x-forwarded-for`, and `x-real-ip`. They are ignored for rate limiting and IP storage.

### Rate-limit and IP use

Host login and forgot-password pass `request.ip` into services:

- `src/services/host-auth.service.ts:123-126`
- `src/services/host-auth.service.ts:189-193`

The vote entry and submission services receive `request.ip` and hash it for limiter keys:

- `src/services/voting.service.ts:46-49`
- `src/controllers/voting.controller.ts:65-80`

The Cloudflare binding receives an already-derived string key; the binding itself is not configured to read visitor headers:

- `src/services/rate-limiter.ts:69-75`

The database fallback hashes the supplied key through `TOKEN_HMAC_SECRET`:

- `src/services/rate-limiter.ts:44-53`

No old registration `ip_hash` exists in the v4 roster schema. The v4 registered-member table has no IP column:

- `src/db/schema/registered-voters.ts:18-36`

Logs redact keys matching `ip`, but the application has no general IP logging list:

- `src/core/logger.ts:7-35`

## Three deployment situations

### A. Straight to the Worker

The code does not read `CF-Connecting-IP`. If Express's socket address under `cloudflare:node` is Cloudflare/adapter-address rather than the real edge visitor, `request.ip` can be shared or unusable. If the exact socket address is the real visitor IP, this may work without configuration.

**Status:** UNVERIFIED. The deployed Cloudflare-to-Express socket envelope must be measured.

The direct request's forged `X-Forwarded-For` value cannot currently change the IP key because the code does not parse `X-Forwarded-For`. It can bypass only if another current fallback key becomes common or permissive, not by forging that header alone.

### B. Through a Vercel rewrite to the Worker

Vercel external rewrite documentation says it forwards request headers identifying the original visitor, including `x-real-ip` and `x-forwarded-for`, with `x-forwarded-host` and `x-forwarded-proto`. This was verified in current Vercel rewrite documentation.

Cloudflare sees the Vercel proxy/server as the connecting client. Cloudflare's current docs say `CF-Connecting-IP` describes the client connecting to Cloudflare, and it warns that stacked-CDN behavior must be handled explicitly.

The backend currently ignores Vercel's `X-Forwarded-For` and `X-Real-IP`, and Express does not trust proxies. It may therefore derive `request.ip` from a Vercel/Cloudflare socket address or proxy address rather than the visitor.

**Likely result:** every visitor can appear as one shared proxy address. This is not proven without a deployed test, but it is the likely outcome of a reverse proxy with `trust proxy=false`.

**Status:** UNVERIFIED for exact deployed socket and header values.

### C. Attacker calls the Worker directly and forges X-Forwarded-For

Current code ignores `X-Forwarded-For`, so a forged value has no direct effect on rate-limit keys.

It may still bypass or share limits for a different reason:

- Express could expose a shared Cloudflare/adapter socket address as `request.ip`.
- A direct attacker could manipulate that shared IP fallback only if the fallback key is not derived correctly or no Cloudflare binding distinction is available.

**Status:** not bypassable through `X-Forwarded-For` alone in the current code. Current behavior may instead over-limit or under-separate all callers due to a proxy/shared socket address.

## Vercel/Cloudflare documentation conclusions

Verified:

- Vercel external rewrites act as reverse proxy/CDN forwarding.
- Vercel forwards original-visitor headers including `x-real-ip` and `x-forwarded-for`.
- Cloudflare sets `CF-Connecting-IP` and warns that proxy/stacked-CDN headers require an explicit trust model.
- Express `trust proxy=false` ignores forwarded IP headers and uses the socket address.

UNVERIFIED:

- Exact header values delivered after this repository's Vercel rewrite plus Cloudflare Worker origin path.
- Whether the Express adapter exposes `CF-Connecting-IP`, Vercel IP, or socket peer through `request.ip`.
- Whether Vercel rewrites preserve or overwrite `CF-Connecting-IP`.
- Whether direct Worker and Vercel-proxy requests reach the app with distinguishable socket remote addresses.

## Recommended design

Add a configurable trusted-proxy mode:

```text
TRUST_PROXY_MODE=none|cloudflare|vercel
```

Add:

```text
PROXY_SHARED_SECRET=<private random secret>
TRUSTED_PROXY_SECRET_HEADER=x-voting-proxy-secret
```

Suggested behavior:

- `none`: use the socket/remote-address result and never trust forwarded headers.
- `cloudflare`: use `CF-Connecting-IP` for requests not accompanied by a Vercel path.
- `vercel`: if `TRUSTED_PROXY_SECRET_HEADER` is present and matches `PROXY_SHARED_SECRET` using constant-time comparison, parse the first comma-separated `X-Forwarded-For` value and validate it as an IP address. Otherwise fall back to `CF-Connecting-IP`; if neither is valid, use a neutral `unknown` key.
- In no case trust raw `X-Forwarded-For` without the shared secret in vercel mode.

The shared secret header should be stripped/overwritten at the proxy so direct clients cannot supply it. The Worker should reject or ignore untrusted combinations rather than honoring arbitrary `X-Forwarded-For`.

Environment variables:

- `TRUST_PROXY_MODE`
- `PROXY_SHARED_SECRET`
- `TRUSTED_PROXY_SECRET_HEADER`

No secrets or values should be logged.

## Tests needed

- Unit test direct socket/no-header fallback.
- Unit test Cloudflare `CF-Connecting-IP`.
- Unit test Vercel first `X-Forwarded-For` value.
- Unit test `X-Forwarded-For` with multiple addresses selects the first only.
- Unit test forged shared-secret header using the wrong secret.
- Unit test missing secret header falls back to `CF-Connecting-IP`.
- Unit test missing both falls back to `unknown`.
- Constant-time secret comparison test.
- Login IP limiter test in each trust mode.
- Vote-enter and vote-submit IP limiter test in each trust mode.
- Database fallback test proving two visitors produce two HMAC keys.
- Cloudflare binding test proving keys differ per derived IP.
- Regression test that `x-forwarded-proto` alone does not affect client-IP trust.

## Frontend change needed

In the Next.js rewrite configuration, add the secret header to external rewrite requests:

- Header name: `x-voting-proxy-secret`
- Header value: a server-only environment variable shared with the Worker
- Do not expose the secret in browser JavaScript or `NEXT_PUBLIC_*` variables.
- Strip or overwrite any client-supplied copy of the header before forwarding.

The frontend should not send a separately encoded real-IP header; Vercel's forwarded visitor headers remain the source of the address when the secret matches.

## What remains unverified

- Exact `request.ip` in the deployed Cloudflare/Node adapter.
- Exact Vercel external rewrite header values.
- Whether the `CF-Connecting-IP` value represents Vercel or the end visitor in the full proxy chain.
- Whether direct Worker access can be prevented separately.

## Manual deployed test

After deployment:

1. Deploy the trusted-proxy implementation to staging.
2. Make one request through Vercel as visitor A and one through Vercel as visitor B.
3. Inspect only HMACed limiter keys or HMACed stored IP fields.
4. Confirm visitor A and visitor B produce different keys.
5. Send a direct Worker request with forged `X-Forwarded-For` values.
6. Confirm it does not alter the trusted Vercel IP path.
7. Send a direct Vercel-proxy request with a wrong secret header.
8. Confirm the request falls back to `CF-Connecting-IP` or `unknown`, not the forged first XFF value.
9. Repeat login and vote-entry rate-limit calls and confirm the 429 behavior matches the intended visitor.

## One-sentence conclusion

The backend currently trusts neither Vercel nor Cloudflare IP headers explicitly and uses Express `request.ip` with `trust proxy=false`, so proxied traffic may be shared or misidentified even though forged `X-Forwarded-For` does not affect the key directly.

## Recommended next action

Add the configurable trusted-proxy resolver before production load testing; default to `none`, implement `vercel` only with a front-end-added shared-secret header and constant-time validation, and keep `cloudflare` as the direct-edge mode.

## Manual work

- Deploy to staging and measure real `request.ip` and incoming forwarded headers.
- Add and configure `TRUST_PROXY_MODE`, `PROXY_SHARED_SECRET`, and `TRUSTED_PROXY_SECRET_HEADER`.
- Add the matching Next.js rewrite header and strip any client-supplied copy.
- Verify distinct visitor IP hashes through Vercel and direct-Worker resistance to forged headers.
