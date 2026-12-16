# UI-2 Landing and Host Auth Audit

Audit date: 2026-12-15

## Brevo Configuration & Delivery Check

| Check | Result | Evidence / Notes |
|---|---|---|
| Node and package manager | PARTIAL | Node `26.13.1`; pnpm `12.4.1`. The audit ran successfully. |
| Environment files | PASS | Backend and frontend `.env.local` files exist; no secret values were displayed or stored. |
| `EMAIL_PAYLOAD_SECRET` | PASS | Set and non-empty. |
| `EMAIL_PROVIDER_KEYS` | PASS | Valid JSON array. The Brevo entry has non-empty `id`, `provider`, `apiKey`, `from`, and `dailyLimit`; field names match the backend Zod schema. |
| Active email provider | PASS after repair | Backend startup now loads `.env.local`; `EMAIL_PROVIDER=brevo` and the active Brevo API key are configured from the validated key pool. |
| Email verification | PASS after repair | `ENABLE_EMAIL_VERIFICATION=true`; signup requires verification. |
| Email tables | PASS | `email_jobs` and `email_provider_keys` exist after migration. |
| Migration state | PASS | `db:migrate` completed after startup dotenv support was added and hash limits were corrected. |
| Queue processor | PASS | `pnpm --dir L:\voting-app\backend run jobs:run` completed successfully. Post-repair queue result: `sent=2`, `failed=0`, `retried=0`. |
| Brevo delivery | PASS | Recent jobs include verification and password-reset messages with `SENT` status and zero `last_error` records. The queue processor dispatched the fresh verification email successfully. |

## Server and Health Check

| Check | Result |
|---|---|
| Backend | PASS - `http://localhost:8787` |
| Frontend | PASS - `http://localhost:3000` |
| Direct `GET /api/v1/health` | PASS - HTTP 200 |
| Frontend proxy health | PASS - HTTP 200 |
| Backend email/key-pool boot errors | PASS | Backend starts with `.env.local`, database auth service is attached, and no email/key-pool boot errors were observed. |

## Landing and Host Auth

| Page / Component | Desktop | Mobile | Result | Evidence / Notes |
|---|---:|---:|---|---|
| Landing `/` | PASS | PASS | PASS | No horizontal overflow, broken images, or raw i18n keys; Commissioner loaded. |
| Sign In dialog | PASS | PASS | PASS | Layout and password visibility controls render. |
| Wrong password | PASS | PASS | PASS | Fresh real-backend login test returned HTTP 401 for a wrong password. |
| Successful login | PASS | PASS | PASS | Fresh verified host login returned HTTP 200 and redirected to `/host`; the desktop dashboard was reached. |
| Temporary account notice | PASS | PASS | PASS | Modal opened and dismissed cleanly. |
| Long-Term account notice | PASS | PASS | PASS | Modal opened and dismissed cleanly. |
| Sign-up empty validation | PASS | PASS | PASS | Empty submission was blocked client-side. |
| Sign-up password toggle | PASS | PASS | PASS | Field changed `password -> text -> password`. |
| Sign-up submission | PASS | Not submitted | PASS | Real signup returned HTTP 202 and verification is required. |
| Verification | PASS | PENDING | PASS | A fresh real-backend host was verified with HTTP 200. |
| Forgot password `/forgot-password` | PASS | PASS | PASS | Rendered cleanly and desktop submission redirected to `/check-email`. |
| Verification resend | PASS | PENDING | PASS after repair | Backend exposes `POST /api/v1/host/auth/resend-verification`; the newest unverified host resend returned HTTP 202 and queued/Sent a replacement verification email. |
| Fresh verification token reproduction | PASS | PASS | PASS | The newest queued token was unused and unexpired; direct `/verify-email` returned HTTP 200 and the host became verified. |
| `/check-email` | PASS | PASS | PASS | Render-only confirmation state passed on both viewports. |
| `/reset-password` | PASS | PASS | PASS | Render-only state passed on both viewports. |
| `/reset-success` | PASS | PASS | PASS | Render-only state passed on both viewports. |
| `/reset-link-expired` | PASS | PASS | PASS | Render-only state passed on both viewports. |
| `/verify-email-pending` | PASS | PASS | PASS | Render-only state passed. |
| `/verify-email` | PASS | PASS | PASS | Render-only state passed on both viewports. |
| `/verify-email-verified` | PASS | PASS | PASS | Render-only state passed on both viewports. |
| `/verification-link-expired` | PASS | PASS | PASS | Render-only state passed on both viewports. |

## Console and Network

- Repaired signup returned HTTP 202.
- Repaired forgot-password submission redirected to `/check-email`.
- Verification resend was implemented as an anti-enumeration `202` endpoint and the frontend pending page now exposes the resend control.
- No signup or forgot-password HTTP 503 was observed in the rerun.
- Repeated MSW initialization warnings appeared because service workers are blocked in the real-backend browser context.
- Landing and auth routes had no horizontal overflow.
- No raw i18n keys or broken images were detected on the route checks.
- A favicon 404 was observed in one landing run.

## Screenshots

- [Landing desktop](screenshots/landing-desktop.png)
- [Landing mobile](screenshots/landing-mobile.png)
- [Sign-in desktop](screenshots/auth-signin-desktop.png)
- [Sign-in mobile](screenshots/auth-signin-mobile.png)
- [Temporary account notice desktop](screenshots/auth-temporary-notice-desktop.png)
- [Long-Term account notice desktop](screenshots/auth-long-term-notice-desktop.png)
- [Sign-up form desktop](screenshots/auth-signup-form-desktop.png)
- [Sign-up validation desktop](screenshots/auth-signup-validation-desktop.png)
- [Sign-in error desktop](screenshots/auth-signin-error-desktop.png)
- [Forgot password desktop](screenshots/forgot-password-desktop.png)
- [Forgot password submitted desktop](screenshots/auth-forgot-password-submitted-desktop.png)

Additional route screenshots are in [screenshots/](screenshots/).

## Copy and Test State

- No older v3 voter-registration, approval-queue, or mobile-only-gate copy was observed.
- The landing/auth UI uses v4 Restricted/Open and host-auth terminology.
- The test host username and real receiving email alias are stored in [state.json](state.json).
- Passwords, verification tokens, API keys, and environment secret values are not stored or printed.
- Two email jobs were processed and recorded as `SENT`, with no last error.
