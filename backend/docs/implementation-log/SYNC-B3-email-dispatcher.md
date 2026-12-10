# SYNC-B3: Email Dispatcher

Date: 2026-12-10

## Goal

Implement D7: provider adapters, persistent queue and key pool, AES-GCM payload encryption, routing/failover/retry processing, templates, capacity helper, and environment documentation.

## Files created

- `src/emails/types.ts`
- `src/emails/providers.ts`
- `src/emails/crypto.ts`
- `src/emails/templates/escape.ts`
- `src/emails/templates/voting-invitation.ts`
- `src/emails/templates/host-verify-email.ts`
- `src/emails/templates/host-reset-password.ts`
- `src/emails/templates/host-temporary-purge-warning.ts`
- `src/emails/templates/host-inactivity-warning.ts`
- `src/emails/templates/index.ts`
- `src/db/schema/email-jobs.ts`
- `src/db/schema/email-provider-keys.ts`
- `src/repositories/email.repository.ts`
- `src/services/email-dispatcher.test.ts`
- `src/db/migrations/0011_email_dispatcher.sql`
- `.env.example`
- `docs/DEPLOYMENT.md`
- `docs/implementation-log/SYNC-B3-email-dispatcher.md`

## Files changed

- `src/services/email.service.ts`
- `src/config/env.ts`
- `src/config/env.test.ts`
- `src/db/schema/enums.ts`
- `src/db/schema/index.ts`
- `src/db/migrations/meta/_journal.json`
- `src/container.ts`
- `src/worker.ts`
- `src/modules/jobs/runner.ts`
- `src/modules/jobs/run.ts`
- `.dev.vars.example`
- `wrangler.toml`
- `src/shared/messages.ts`
- `docs/api.md`
- `docs/error-keys.md`

## Files deleted

- None.

## Decisions and deviations

- Brevo endpoint and JSON shape were checked against the official Brevo send-transac-email documentation.
- Resend `/emails` endpoint and JSON shape were checked against the official Resend API reference.
- Mailjet `/v3.1/send` endpoint and Basic-auth JSON shape were checked against the official Mailjet Send API documentation.
- Free-tier daily limits, account-specific current quotas and terms-of-service are marked UNVERIFIED; only provider pool behavior and the 600-email planning estimate are represented.
- Provider keys remain in `EMAIL_PROVIDER_KEYS` and are never written to database rows or log entries.
- Payload encryption uses AES-GCM with Web Crypto and an `EMAIL_PAYLOAD_SECRET`-derived SHA-256 key.
- Queue claiming uses lease timestamps plus status/lease conditions, bounded to 20 jobs.
- Host account email callers use the dispatcher queue through the request database client.
- The `processEmailQueue` worker run is attached to the existing every-minute Cron.

## Commands run

- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`

No `pnpm keys:list` script exists.

## Test results

- `pnpm typecheck`: passed
- `pnpm lint`: passed
- `pnpm test`: 14 test files passed, 94 tests passed
- Tests cover failover, permanent failure, temporary backoff, encryption/decryption, idempotent empty processing, remaining capacity and secret-safe console logging.

## Manual steps

- Set `EMAIL_PAYLOAD_SECRET` to a private value of at least 32 characters.
- Set `EMAIL_PROVIDER_KEYS` with one JSON entry per distinct provider.
- Create sender identities/domains in each provider account.
- Verify current free-tier limits and terms before production use.
- Run `pnpm db:migrate` after review.
- Configure the Worker secret through `wrangler secret put EMAIL_PROVIDER_KEYS` and `wrangler secret put EMAIL_PAYLOAD_SECRET`.

## Open questions

- Current provider account free-tier limits and pricing are UNVERIFIED and must be confirmed by the owner.
- Brevo, Resend and Mailjet sender-domain requirements are provider-account dependent.
- The 600-email daily planning capacity is an estimate, not a provider guarantee.
- The queue repo uses lease timestamps rather than PostgreSQL `FOR UPDATE SKIP LOCKED`; equivalent idempotency is implemented by conditional claim updates.
