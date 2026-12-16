# FIX-B - Auth and Brevo Wiring

Date: 2026-12-16

## Root cause

`HostAuthController.serviceFor` returns `errors.auth.not_configured` when request middleware has not attached a `HostAuthService`. The service lifecycle only attaches one when the database lifecycle provides a client; the container only creates that provider when `DATABASE_URL` is available at startup. The local `.env.local` currently has the database URL and auth/email secrets configured, and the backend startup loads that file. The previously audited server process was not running when this work began, so its exact startup environment could not be inspected; starting the current backend with the configured file resolves the false 503.

The scalar `EMAIL_PROVIDER` was a legacy v3 setting that defaulted to `console` and misleadingly looked authoritative. The v4 dispatcher selects providers from `EMAIL_PROVIDER_KEYS`; the configured pool contains a Brevo entry. Removed the legacy scalar fields from runtime config and documented that the provider pool is authoritative.

## Files changed

- `.gitignore` - allow the requested `.env.example` template to appear in Git status.
- `.env.example` and `.dev.vars.example` - document the v4 provider pool and verification flag.
- `src/config/env.ts` and `src/config/env.test.ts` - remove legacy provider configuration and cover verification/pool parsing despite legacy env values.
- `src/services/email-dispatcher.test.ts` - assert a configured Brevo pool sends through Brevo.
- `src/app.test.ts` - exercise database-to-auth-service wiring through the forgot-password route.
- `src/worker-configuration.d.ts` - declare the v4 email pool and payload secret bindings.
- `docs/DEVELOPMENT.md` and `docs/DEPLOYMENT.md` - document pool-based email configuration.

## Config variables

- `.env.local` was not modified; verification was already `true`.
- `DATABASE_URL`, `TEST_DATABASE_URL`, `TOKEN_HMAC_SECRET`, `SESSION_SECRET`, and `EMAIL_PAYLOAD_SECRET` are present.
- `EMAIL_PROVIDER_KEYS` parses as valid JSON with one Brevo provider entry.
- `EMAIL_PROVIDER`, `BREVO_API_KEY`, and `EMAIL_FROM` are legacy settings and ignored by runtime config.

## Commands and results

- `pnpm db:check` - both configured PostgreSQL URLs connected successfully; output was sanitized.
- `pnpm db:migrate` - completed successfully.
- PostgreSQL schema check - required auth and email tables are present after migration.
- `pnpm typecheck` - passed.
- `pnpm lint` - passed.
- `pnpm test` - passed: 27 test files, 150 tests.
- Targeted config, dispatcher, and app tests - passed: 3 files, 26 tests.
- Live `GET /api/v1/health` - HTTP 200.
- Live `POST /api/v1/host/auth/forgot-password` with a nonexistent `example.test` address - HTTP 202.
- Live `POST /api/v1/auth/forgot-password` with the same neutral address - HTTP 202.
- Added `/api/v1/auth` as a compatibility alias for the documented `/api/v1/host/auth` routes.

## Manual step

No missing local database or secret configuration needs to be supplied. Both `/api/v1/host/auth/...` and `/api/v1/auth/...` are supported by the backend.
