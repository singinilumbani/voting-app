# Deployment

## Trusted proxy secret

Generate a private 32-character-or-longer shared secret. Store it as `PROXY_SHARED_SECRET` in the Worker:

```powershell
pnpm exec wrangler secret put PROXY_SHARED_SECRET
```

Set `TRUSTED_PROXY=vercel` only when the frontend rewrite adds `x-proxy-secret` from a server-only environment variable and strips client-supplied copies. The backend requires the secret to be at least 32 characters.


## Environment variables

| Variable | Default | Validation |
| --- | --- | --- |
| `RETENTION_DAYS` | `4` | Integer 3–5 |
| `ABANDONED_ACCOUNT_DAYS` | `30` | Integer 1–365 |
| `SESSION_TTL_DAYS` | `30` | Integer 1–365 |
| `EMAIL_VERIFICATION_TTL_HOURS` | `24` | Integer 1–168 |
| `PASSWORD_RESET_TTL_HOURS` | `1` | Integer 1–168 |
| `PASSWORD_MIN_LENGTH` | `12` | Integer 1–128 |
| `PASSWORD_MAX_LENGTH` | `128` | Integer 1–128 |
| `PASSWORD_HASH_ITERATIONS` | `5000` | Beta new-hash work factor; must not exceed the max |
| `PASSWORD_HASH_TARGET_ITERATIONS` | `600000` | OWASP target for PBKDF2-HMAC-SHA256 |
| `PASSWORD_HASH_MAX_ITERATIONS` | `5000` | Free-plan safety ceiling; raise only with a paid-plan CPU decision |
| `ROSTER_MAX_MEMBERS` | `2500` | Integer 1–50000 |
| `EMAIL_PROVIDER_KEYS` | `[]` | JSON array of provider key objects |
| `EMAIL_PAYLOAD_SECRET` | none | Private string, at least 32 characters |
| `CLOUDINARY_ENV_PREFIX` | `dev` locally or `prod` in production | `dev` or `prod` |
| `CLOUDINARY_UPLOAD_FOLDER` | `voting-app` | Asset folder root |
| `TRUSTED_PROXY` | `cloudflare` | `none`, `cloudflare`, or `vercel` |
| `PROXY_SHARED_SECRET` | none | Required, at least 32 characters, only in `vercel` mode |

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
