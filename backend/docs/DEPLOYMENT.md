# Deployment

## Trusted proxy secret

Generate a private 32-character-or-longer shared secret. Store it as `PROXY_SHARED_SECRET` in the Worker:

```powershell
pnpm exec wrangler secret put PROXY_SHARED_SECRET
```

Set `TRUSTED_PROXY=vercel` only when the frontend rewrite adds `x-proxy-secret` from a server-only environment variable and strips client-supplied copies. The backend requires the secret to be at least 32 characters.


## Environment variables

The table is the complete runtime configuration matrix. `Local` is development, `Beta` is staging, and `Official` is the production deployment. Values marked `owner` require a deployment decision.

| Variable | Purpose | Local | Beta | Official | Secret |
| --- | --- | --- | --- | --- | --- |
| `APP_ENV` | Runtime environment | `development` | `staging` | `production` | No |
| `DB_DRIVER` | Database client | `pg` | `neon` | `neon` | No |
| `DATABASE_URL` | Database connection | Local PostgreSQL URL | Staging Neon URL | Official Neon URL | Yes |
| `PORT` | Local HTTP port | `8787` | Not used | Not used | No |
| `APP_BASE_URL` | Public application base URL | `http://localhost:3000` | Owner staging URL | Owner official URL | No |
| `COOKIE_DOMAIN` | Shared cookie parent domain | Empty | Owner staging parent domain | Owner official parent domain | No |
| `CORS_ORIGINS` | Exact credentialed browser origins | `http://localhost:3000` | Owner staging URL | Owner official URL | No |
| `TRUSTED_PROXY` | Client-IP trust mode | `cloudflare` | `cloudflare` or `vercel` | `cloudflare` or `vercel` | No |
| `PROXY_SHARED_SECRET` | Vercel proxy shared secret | Empty | Required, 32+ chars, if Vercel mode | Required, 32+ chars, if Vercel mode | Yes |
| `PASSWORD_HASH_ITERATIONS` | New-password PBKDF2 work factor | `5000` | `5000` | `5000` until paid-plan decision | No |
| `PASSWORD_HASH_TARGET_ITERATIONS` | OWASP target work factor | `600000` | `600000` | `600000` | No |
| `PASSWORD_HASH_MAX_ITERATIONS` | Rehash ceiling | `5000` | `5000` | `5000` until paid-plan decision | No |
| `ENABLE_EMAIL_VERIFICATION` | Enforce host email verification | `false` | `false` | Owner decision | No |
| `EMAIL_PROVIDER` | Legacy host-email provider | `console` | `console` or `brevo` | `console` or `brevo` | No |
| `BREVO_API_KEY` | Legacy Brevo API key | Empty | Required if provider is Brevo | Required if provider is Brevo | Yes |
| `EMAIL_FROM` | Legacy host-email sender | `noreply@example.test` | Owner verified sender | Owner verified sender | No |
| `EMAIL_PROVIDER_KEYS` | Dispatch provider-key pool | `[]` | JSON provider-key array | JSON provider-key array | Yes |
| `EMAIL_PAYLOAD_SECRET` | AES-GCM payload encryption key | 32+ character local value | 32+ character staging secret | 32+ character official secret | Yes |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary account name | Owner local account | Owner staging account | Owner official account | No |
| `CLOUDINARY_API_KEY` | Cloudinary API key | Owner local value | Owner staging value | Owner official value | No |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret | Owner local secret | Owner staging secret | Owner official secret | Yes |
| `CLOUDINARY_ENV_PREFIX` | Asset environment prefix | `dev` | `dev` | `prod` | No |
| `CLOUDINARY_UPLOAD_FOLDER` | Cloudinary asset folder root | `voting-app` | `voting-app` | `voting-app` | No |
| `TOKEN_HMAC_SECRET` | Token and rate-limit HMAC key | 32+ character local value | 32+ character staging secret | 32+ character official secret | Yes |
| `SESSION_SECRET` | Host session signing key | 32+ character local value | 32+ character staging secret | 32+ character official secret | Yes |
| `PUBLIC_POLL_BALLOT_CEILING` | Open-mode ballot ceiling | `2500` | `2500` | `2500` | No |
| `ROSTER_MAX_MEMBERS` | Restricted roster design ceiling | `2500` | `2500` | `2500` | No |
| `RETENTION_DAYS` | Raw-data retention after conclusion | `4` | `4` | `4` | No |
| `ABANDONED_ACCOUNT_DAYS` | Abandoned temporary-account lifetime | `30` | `30` | `30` | No |
| `SESSION_TTL_DAYS` | Absolute host-session lifetime | `30` | `30` | `30` | No |
| `EMAIL_VERIFICATION_TTL_HOURS` | Email-verification lifetime | `24` | `24` | `24` | No |
| `PASSWORD_RESET_TTL_HOURS` | Password-reset lifetime | `1` | `1` | `1` | No |
| `PASSWORD_MIN_LENGTH` | Minimum password length | `12` | `12` | `12` | No |
| `PASSWORD_MAX_LENGTH` | Maximum password length | `128` | `128` | `128` | No |
| `DB_STATEMENT_TIMEOUT_MS` | pg/Neon statement timeout | `8000` | `8000` | `8000` | No |
| `RATE_LIMIT_IP_MULTIPLIER` | Scales only per-IP limits outside production | `1` | `1` or staging load-test value | `1` only | No |
| `RESTRICTED_SIGNIN_PER_IP_PER_MINUTE` | Restricted sign-in/vote-entry per-IP limit | `20` | `20` | `20` | No |
| `ROSTER_IMPORT_PER_HOST_PER_HOUR` | JSON roster import per-host limit | `20` | `20` | `20` | No |
| `ROSTER_MANUAL_PER_HOST_PER_HOUR` | Manual member-add per-host limit | `120` | `120` | `120` | No |
| `INVITATION_DISPATCH_PER_STATION_PER_HOUR` | Station dispatch limit | `6` | `6` | `6` | No |
| `INVITATION_RESEND_PER_MEMBER_PER_HOUR` | Per-member resend limit | `10` | `10` | `10` | No |

### Test and local script variables

| Variable | Purpose | Local | Beta | Official | Secret |
| --- | --- | --- | --- | --- | --- |
| `TEST_DATABASE_URL` | Test database connection used by test helpers | Local test database URL | Not used | Not used | Yes |
| `DEMO_HOST_EMAIL` | Seed script host email | Owner local value | Not used | Not used | No |
| `DEMO_HOST_PASSWORD` | Seed script host password | Owner local value | Not used | Not used | Yes |

## Email provider secret

Set `EMAIL_PAYLOAD_SECRET` to a private random value of at least 32 characters.

Set `EMAIL_PROVIDER_KEYS` to one JSON array containing one entry per provider key:

```json
[{"id":"brevo-primary","provider":"brevo","apiKey":"REDACTED","from":"noreply@example.com","dailyLimit":300},{"id":"resend-primary","provider":"resend","apiKey":"REDACTED","from":"noreply@example.com","dailyLimit":100},{"id":"mailjet-primary","provider":"mailjet","apiKey":"REDACTED","apiSecret":"REDACTED","from":"noreply@example.com","dailyLimit":200}]
```

Never store provider API keys in `email_provider_keys` or logs. The database table stores only provider state and limits.

### Windows quoting

In PowerShell, use a here-string or a JSON file with `wrangler secret put`, for example:

```powershell
wrangler secret put EMAIL_PROVIDER_KEYS
```

Paste one line of JSON at the prompt. Avoid unescaped outer quotes in `set EMAIL_PROVIDER_KEYS=...` commands; `wrangler secret put` and `.dev.vars` are safer. In `.dev.vars`, keep the JSON on one line and use double quotes inside it.

## Capacity

The pool should contain distinct Brevo, Resend and Mailjet accounts. The D7 planning estimate is roughly 600 delivered messages per day across three providers, but real free-tier limits and current terms must be verified by the account owner. Use provider dashboards and account limits rather than this planning estimate.

Creating several accounts at one provider to evade limits may violate provider terms. Use one account per distinct provider and rotate keys across providers.

The `estimatedDailyCapacity()` helper returns the sum of each enabled key's remaining window limit.

## Cron

The Worker runs the queue in the existing every-minute station tick cron. The queue is also callable on demand after dispatch actions.

## Cloudinary console setup

Enable Dynamic Folder Mode, disable unsigned uploads, disable Automatic Backup, and enable Strict Transformations.

Create signed upload presets:

- `candidate_photo_signed`: signed mode, formats `jpg,png,webp`, overwrite enabled, incoming transformation `c_limit,w_800,h_800,q_auto:good`.
- `host_branding_signed`: signed mode, formats `jpg,png,webp`, overwrite enabled, incoming transformation `c_limit,w_800,h_800,q_auto:good`.

Create named transformations:

- `ballot_card_thumb`: `c_fill,g_face,w_320,h_320,f_auto,q_auto:eco`
- `ballot_card_placeholder`: `e_blur:1000,q_1,w_40`

Set `CLOUDINARY_ENV_PREFIX=dev` for development or `prod` for official environments. `CLOUDINARY_UPLOAD_FOLDER` remains `voting-app`.

The Cloudinary Admin API is rate-limited. Prefix purge and folder deletion should use small batches, stop on API failure, and retry on the next scheduled retention/account-lifecycle run. Do not call prefix purge as a blocking database transaction.
