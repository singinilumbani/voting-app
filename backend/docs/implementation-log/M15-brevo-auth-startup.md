# M15 - Brevo Auth Startup Fix

## Summary

Fixed local backend startup so `.env.local` is loaded before configuration and dependency construction.

## Changes

- Added dotenv loading to `src/server.ts`.
- Added dotenv loading to `src/db/scripts/migrate.ts`.
- Activated `EMAIL_PROVIDER=brevo`.
- Enabled `ENABLE_EMAIL_VERIFICATION=true`.
- Synchronized `BREVO_API_KEY` from the validated Brevo entry in `EMAIL_PROVIDER_KEYS`.
- Set `PASSWORD_HASH_MAX_ITERATIONS` to a value compatible with the configured password hash iteration count.
- Added `POST /api/v1/host/auth/resend-verification` with anti-enumeration behavior and replacement verification tokens.
- Verified the newest queued verification token as unused and unexpired; direct verification returned HTTP 200 and marked the host verified.

## Verification

- Backend typecheck, lint, and all 27 Vitest files passed.
- Direct and frontend-proxied health checks returned HTTP 200.
- Signup returned HTTP 202 with verification required.
- Forgot-password submission redirected to the check-email UI.
- The email queue sent 2 jobs; database records showed 2 `SENT` jobs and zero `last_error` rows.
