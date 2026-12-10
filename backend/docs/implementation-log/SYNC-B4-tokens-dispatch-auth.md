# SYNC-B4: Tokens, Dispatch and Restricted Authentication

Date: 2026-12-10

## Goal

Implement D4 and D5: invitation dispatch and resend, dispatch status, start-voting unsent warnings, and Restricted email-plus-token sign-in.

## Files created

- `src/controllers/invitation.controller.ts`
- `src/middleware/invitation-service-lifecycle.ts`
- `src/services/invitation.service.ts`
- `src/services/invitation.service.test.ts`
- `src/services/voting-d4.test.ts`
- `src/services/station-d4.test.ts`
- `src/db/migrations/0012_roster_member_flag.sql`
- `docs/implementation-log/SYNC-B4-tokens-dispatch-auth.md`

## Files changed

- `src/routes/host-stations.ts`
- `src/app.ts`
- `src/container.ts`
- `src/core/types.ts`
- `src/core/express-locals.d.ts`
- `src/controllers/voting.controller.ts`
- `src/controllers/station.controller.ts`
- `src/services/voting.service.ts`
- `src/services/voting.repository.ts`
- `src/repositories/voting.repository.ts`
- `src/services/station.service.ts`
- `src/services/station.repository.ts`
- `src/repositories/station.repository.ts`
- `src/services/email.service.ts`
- `src/repositories/email.repository.ts`
- `src/repositories/roster.repository.ts`
- `src/db/schema/registered-voters.ts`
- `src/db/migrations/meta/_journal.json`
- `src/shared/messages.ts`
- `src/shared/index.ts`
- `docs/api.md`
- `docs/error-keys.md`
- `docs/spec-sync/frontend-handoff.md`

## Files deleted

- None.

## Decisions and deviations

- Dispatch and resend generate tokens through `generateVoterToken`; only the station-scoped HMAC is stored.
- The plaintext token remains in the encrypted invitation queue payload; resend invalidates the previous hash before queueing.
- Dispatch is allowed in DRAFT or OPEN and rejected after CLOSED.
- Start-voting now reports `unsentCount` and `requiresConfirmation` before confirmation.
- Restricted sign-in accepts email and token only.
- Unknown email and wrong token use `errors.vote.invalidCredentials`.
- Five wrong attempts lock for 15 minutes and ten wrong attempts set `flagReason`.
- Public Poll behavior remains unchanged.

## Commands run

- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`

No `pnpm keys:list` script exists.

## Test results

- `pnpm typecheck`: passed
- `pnpm lint`: passed
- `pnpm test`: 17 test files passed, 101 tests passed

## Manual steps

- Run `pnpm db:migrate`.
- Configure `EMAIL_PROVIDER_KEYS` and `EMAIL_PAYLOAD_SECRET`.
- Update the frontend to call dispatch/resend/status and to submit email-plus-token sign-in.
- Review provider and queue operations before production dispatch.

## Open questions

- The exact D4 resend edit-window rule remains tied to roster lock behavior: this implementation keeps roster writes DRAFT-only and allows resend in DRAFT or OPEN until CLOSED.
- Provider-specific delivery confirmations remain provider-dependent and are marked in SB3 as unverified.
