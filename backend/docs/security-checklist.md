# API security checklist

This checklist describes the backend beta protections, their boundaries, and operational assumptions. It is not a claim that either voting mode can prevent all fraud.

## v4 data and dispatch protections

- `registered_voters` stores roster identity, HMAC token hash, dispatch state and vote state. Raw plaintext tokens exist only in encrypted email job payloads and the recipient's inbox; they are never logged, stored clear or returned by an API.
- `email_jobs` stores encrypted payloads, queue status and lease/attempt metadata. `email_provider_keys` stores limits and cooldown state, never provider API keys.
- Email provider API keys are supplied through `EMAIL_PROVIDER_KEYS` and `EMAIL_PAYLOAD_SECRET` is required for payload encryption.
- Roster import is JSON-only and capped at 500 rows. The station limit defaults to 2,500 members. Import and manual-add operations have host-hourly limits.
- Restricted sign-in uses email plus HMAC token; unknown email and wrong token share the same key. Five failures lock 15 minutes and ten flag the member.
- Cloudinary uploads are signed for DRAFT stations only. Staging public IDs are host-prefix-owned and committed candidates/logos store public IDs only.
- Retention deletes roster rows, token hashes and station email jobs before archiving non-premium stations. Cloudinary prefix purge is isolated and retried.
- Default application limits: host login and forgot-password use the strict Cloudflare binding at 5/minute and the database fallback at 5/15 minutes, per IP and username/email; Restricted sign-in and vote-entry 20/minute/IP; Open ballot submission 20/minute/IP; per-email Restricted lockout 5 failures/15 minutes authoritative; roster import 20/hour/host; manual member add 120/hour/host; invitation dispatch 6/hour/station; resend 10/hour/member.
- `RATE_LIMIT_IP_MULTIPLIER` may scale per-IP limits outside production; production startup rejects values above 1.
- `DB_STATEMENT_TIMEOUT_MS` defaults to 8000 ms for pg and Neon; HTTP 408 does not by itself cancel in-flight database/application work.
- Cloudinary signed uploads are limited to 2 MB (`maxBytes: 2097152`) and store public IDs only.
- Results access credentials have no separate expiry and remain valid until the station is archived or purged.

## Protections implemented

- **Credential and ballot tokens:** host sessions, password-reset tokens, verification tokens, voter tokens, and signed ballot/results credentials are random or cryptographically signed and stored as hashes where persisted. Hash/signature comparisons use constant-time comparison after lookup. Voter tokens are station-scoped.
- **Restricted token attempts:** the roster-member row is the source of truth. Five wrong email/token attempts lock that member for 15 minutes; ten failed attempts flag the member. Unknown email and wrong token use the same response key. The plaintext token is never stored in rate-limit counters.
- **Request limits:** host login and forgot-password are limited by IP and username/email; roster import and manual-add are host-hourly limits; vote entry is limited by IP; and ballot submission is IP plus Restricted member protection. Identifiers passed to Cloudflare or persisted in the fallback counter table are HMACed with `TOKEN_HMAC_SECRET`.
- **Rate limiter selection:** Workers use Cloudflare Rate Limiting bindings. The bindings use five requests per minute for the strict namespace and 30 per minute for the loose namespace. Non-Workers use atomic PostgreSQL counters with expiration. Expired fallback rows are deleted in bounded batches during rate-limit operations.
- **Rate-limit boundary:** Cloudflare counters are per data-center location and eventually consistent; they are an abuse signal, not an exact global accounting or authorization mechanism. The Closed Vote failed-token lockout remains enforced in PostgreSQL, not by the Cloudflare binding. Fallback limits are shared through PostgreSQL.
- **Cross-origin requests:** credentialed CORS responses are limited to exact origins in `CORS_ORIGINS`; unknown `Origin` values are rejected. Non-browser requests without an `Origin` header are accepted and do not receive cross-origin permission headers.
- **Host session cookie:** `host_session` is `HttpOnly`, `Secure`, `SameSite=Lax`, and `Path=/`. Set `COOKIE_DOMAIN` to the common parent domain when app/API subdomains need a shared cookie domain. Leave it empty for local development.
- **Transport and request handling:** security headers disable content sniffing and framing; HSTS is added to HTTPS requests. JSON bodies are limited to 1 MiB. Requests exceeding 30 seconds receive a message-key timeout response; the local Node server also has request and header timeouts.
- **Error and log handling:** API errors use message keys and request IDs. Unexpected errors return a generic internal key; stack traces, SQL messages, and raw exception details are not returned. Structured log fields containing credentials, tokens, personal identifiers, or cookie values are redacted.
- **Enumeration resistance:** login failures do not distinguish unknown username, incorrect password, or unverified email. Forgot-password responses are identical for known and unknown addresses. Signup and profile updates use one generic conflict key for duplicate usernames and emails.
- **Ballot secrecy:** `cast_votes` remains without voter/device references or timestamps. Responses do not echo choices, and Closed Vote audit data is sourced from check-in records rather than ballot rows.

## Soft signals only

- **IP address:** used only to group or limit requests. It is not an identity and is not a basis for rejecting a voter. Carrier NAT and shared venue Wi-Fi can place many genuine voters behind one IP. Registration clusters are only a host hint.
- **Device fingerprint:** used only for Mode B duplicate hints. It can collide for similar devices or change in privacy-focused browsers.
- **Client device UUID:** station-scoped and used for Public Poll's one-device soft limit. Clearing browser storage or using another device can bypass it.
- **Mobile-only checks:** removed from v4. Do not infer identity or enforce a mobile-only gate.

## Known limits from the specification

- **Section 4.1:** neither mode can stop a dishonest host or repeated abuse. Public Poll is open-link and its results are explicitly unverified. Restricted Mode relies on the host-managed roster and does not independently verify identity.
- **Section 5.1:** identical phone models can share a fingerprint; privacy-focused browsers can randomize fingerprint inputs; and family members may share devices. Device identifiers and fingerprints are personal data, must be disclosed to voters, remain station-scoped, and are purged with election data.
- **Section 5.3:** shared networks make IP-based person identification unreliable. Per-IP clusters are hints only.
- **Section 12.2:** token guessing protection depends on HMAC lookup and lockout because voter tokens have approximately 60 bits of entropy. Cloudflare counters remain soft; the member attempt count and lockout are the authoritative Restricted control.
- **Signup collision behavior:** the selected generic-conflict contract hides whether a username or email collided, but a `409` still reveals that at least one submitted identifier is already in use. Making that fully indistinguishable from successful signup would also require changing the existing immediate-session signup behavior.

## Deployment checklist

## Password hashing

- Beta new passwords use `PASSWORD_HASH_ITERATIONS`, default 5,000, matching the report's largest local value with headroom for the Workers free-plan limit.
- The OWASP target is `PASSWORD_HASH_TARGET_ITERATIONS=600000`. The gap is intentional while the backend remains on the free Workers plan.
- Raising 600,000 iterations requires a paid Workers plan or another deployment plan with a higher CPU limit; it must be measured in staging first.
- `PASSWORD_HASH_MAX_ITERATIONS` defaults to 5,000 and prevents a paid-plan setting from being accidentally applied beyond the free-plan-safe ceiling.
- Verification reads the iteration count stored in `pbkdf2-sha256$iterations$salt$hash`.
- Successful logins rehash stored hashes below the configured value once, silently skipping on failure. Rehashing cannot exceed the configured max.

## Explicit limits and database timeout

- Restricted sign-in per IP: 20 attempts/minute. The per-email lockout remains authoritative at 5 failures/15 minutes.
- Roster import: 20 requests/hour/host.
- Manual member addition: 120/hour/host.
- Invitation dispatch: 6/hour/station.
- Single-member resend: 10/hour/member.
- `RATE_LIMIT_IP_MULTIPLIER` scales only per-IP limits outside production.
- `DB_STATEMENT_TIMEOUT_MS` defaults to 8000 ms and is applied to both pg and Neon clients. HTTP 408 handling does not cancel application/database work by itself.

## Account lifecycle

- Temporary accounts receive `purge_at` from a single account lifecycle calculation. Active stations keep it null; concluded stations set it to the latest conclusion time plus `RETENTION_DAYS`.
- Temporary accounts that never launch a station are purged `ABANDONED_ACCOUNT_DAYS` after their last login/created anchor.
- The 48-hour warning is the only warning source and reads `purge_at` directly.
- Session lifetime is configurable by `SESSION_TTL_DAYS`, email verification by `EMAIL_VERIFICATION_TTL_HOURS`, and password reset by `PASSWORD_RESET_TTL_HOURS`.

## Trusted proxy IP

- `TRUSTED_PROXY=cloudflare` uses `CF-Connecting-IP` and ignores `X-Forwarded-For`.
- `TRUSTED_PROXY=none` uses a validated socket address and ignores forwarded IP headers.
- `TRUSTED_PROXY=vercel` trusts the first `X-Forwarded-For` value only when `x-proxy-secret` matches `PROXY_SHARED_SECRET` using constant-time comparison; otherwise it falls back to `CF-Connecting-IP` or `unknown`.
- `PROXY_SHARED_SECRET` is required and must be at least 32 characters in Vercel mode.
- Password length uses `PASSWORD_MIN_LENGTH` and `PASSWORD_MAX_LENGTH`, with defaults 12 and 128.
- Duplicate username/email signup still returns generic HTTP 409 as an accepted beta risk. Production email verification may revisit stronger enumeration resistance.

- Set strong, private `TOKEN_HMAC_SECRET` and `SESSION_SECRET` values (at least 32 characters), `COOKIE_DOMAIN` as appropriate, and an exact allowlist in `CORS_ORIGINS`.
- Ensure the `STRICT_RATE_LIMITER` and `LOOSE_RATE_LIMITER` namespace IDs in [wrangler.toml](../wrangler.toml) are unique in the Cloudflare account before deployment.
- Apply the generated migration that creates `rate_limit_counters` to databases used by local/non-Workers runtimes.
- Use HTTPS in deployed environments and keep cookies Secure; do not expose secrets or personal data in logs.
