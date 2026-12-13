# Resolved Ambiguities Register

This register maps each ambiguity in [Backend_ambiguities.md](./Backend_ambiguities.md) to the current implementation and its proof.

## Owner action checklist

- [ ] Choose the production email provider, sender identity/domain and current provider limits.
- [ ] Approve production hosting URLs, database target, CORS origins and cookie domain.
- [ ] Decide whether to move from the 5,000-iteration beta hash default to a paid Workers plan and 600,000 iterations.
- [ ] Complete Cloudinary console setup and verify live prefix purge/folder deletion.
- [ ] Add the `x-proxy-secret` header in the frontend Vercel rewrite and strip client-supplied copies.
- [ ] Run the v4 staging load test and decide the 2,500-voter capacity recommendation.
- [ ] Switch to Node 22 and run the deployed Worker/Neon smoke and Worker CPU/subrequest checks.
- [ ] Decide the OneKhusa integration pack and any legal/operational legacy retention policy.
- [ ] Run `pnpm audit`, review advisories and decide package upgrades or accepted risks.

## Resolution map

| Ambiguity | Resolution | Implemented in | Proof |
| --- | --- | --- | --- |
| Temporary-account purge timing | `computePurgeAt(account, stations)` is the sole calculation; active stations keep null, concluded stations add `RETENTION_DAYS`, abandoned accounts use `ABANDONED_ACCOUNT_DAYS`. | `src/services/account-lifecycle.ts`, `src/services/host-auth.service.ts`, `src/repositories/host-auth.repository.ts`, `src/modules/jobs/jobs.repository.ts` | `src/services/account-lifecycle.test.ts` |
| Account deletion confirmation | Exact typed confirmation is `DELETE`. | `src/controllers/host-auth.controller.ts`, `src/services/host-auth.service.ts` | `src/services/host-auth.service.test.ts`, `src/controllers/host-auth.integration.test.ts` |
| Account deletion data | The account deletion transaction removes owned stations, categories, candidates, roster members, device records, cast votes, email jobs and activity rows. | `src/repositories/host-auth.repository.ts`, `src/modules/jobs/jobs.repository.ts` | `src/controllers/host-auth.integration.test.ts`, `src/db/database-lifecycle.test.ts` |
| Cloudinary cleanup | DRAFT deletion, retention and account deletion call prefix purge; failure is non-blocking and retryable. | `src/services/cloudinary.service.ts`, `src/services/station.service.ts`, `src/modules/jobs/jobs.repository.ts` | `src/services/cloudinary.service.test.ts`, `src/services/station-contract.test.ts` |
| Email provider | Provider dispatch is configurable through the provider-key pool; production provider/sender choice remains owner action. | `src/emails/providers.ts`, `src/services/email-dispatcher.ts`, `src/config/env.ts` | `src/services/email-dispatcher.test.ts` |
| Password hashing | New hashes use configured iterations; verify reads stored iterations; successful login upgrades below configured value up to the configured maximum. | `src/services/password-hasher.ts`, `src/services/host-auth.service.ts`, `src/config/env.ts` | `src/services/host-auth.service.test.ts`, `src/shared/crypto/crypto.test.ts` |
| Session lifetime | Absolute session lifetime defaults to 30 days. | `src/config/env.ts`, `src/services/host-auth.service.ts` | `src/config/env.test.ts`, `src/services/host-auth.service.test.ts` |
| Email-verification-token lifetime | Verification token lifetime defaults to 24 hours. | `src/config/env.ts`, `src/services/host-auth.service.ts` | `src/config/env.test.ts`, `src/services/host-auth.service.test.ts` |
| Strong-password threshold | Password length defaults to 12–128 and is configurable. | `src/shared/constants.ts`, `src/config/env.ts` | `src/config/env.test.ts`, `src/services/host-auth.service.test.ts` |
| Signup conflict disclosure | Generic HTTP 409 remains the accepted beta behavior. | `src/controllers/host-auth.controller.ts`, `src/services/host-auth.service.ts` | `src/services/host-auth.service.test.ts` |
| Phone blocking semantics | Phone blocking and registration approval actions are removed. | `src/routes/host-stations.ts`, `src/services/voting.service.ts`, `src/db/schema/registered-voters.ts` | `src/services/station-contract.test.ts`, `src/services/voting-d4.test.ts` |
| Raw token privacy | Raw voter tokens exist only in encrypted job payloads and recipient inbox; signed session/results credentials are separate successful-response values. | `src/emails/crypto.ts`, `src/emails/templates/voting-invitation.ts`, `src/services/voting.service.ts` | `src/services/email-dispatcher.test.ts`, `src/services/voting-d4.test.ts` |
| Vote-entry IP threshold | Restricted sign-in/vote-entry per-IP limit defaults to 20/minute and is configurable. | `src/container.ts`, `src/config/env.ts`, `src/services/voting.service.ts` | `src/config/env.test.ts`, `src/services/voting-d4.test.ts` |
| Results access-token lifetime | Results access credentials have no separate expiry and remain valid until station archive/purge. | `src/services/voting.service.ts`, `src/modules/jobs/jobs.repository.ts` | `src/services/voting-d4.test.ts`, `src/modules/jobs/retention-d9.test.ts` |
| Audit pagination and retention | Audit is station-wide, 500 default/max, cursor-paged and check-in-only. | `src/controllers/analytics.controller.ts`, `src/services/analytics.service.ts`, `src/repositories/analytics.repository.ts` | `src/services/analytics-d9-d11.test.ts` |
| Abstention percentages | Abstain count/percent are included per category and in the denominator. | `src/services/voting.service.ts`, `src/services/analytics.service.ts`, `src/shared/analytics-leaderboard.ts` | `src/shared/analytics-leaderboard.test.ts`, `src/services/analytics-d9-d11.test.ts` |
| Load-test rate-limit setup | Staging-only IP multiplier is explicit and production rejects values above 1. | `src/config/env.ts`, `src/container.ts` | `src/config/env.test.ts`, `src/services/rate-limiter.test.ts` |
| Registration/status limits | Removed registration/status endpoints have no limit groups. | `src/app.ts`, `src/routes/host-stations.ts`, `src/container.ts` | `src/services/station-contract.test.ts`, `src/app.test.ts` |
| Ballot grouping | `cast_votes` has no ballot-group ID and no endpoint groups rows into ballots. | `src/db/schema/cast-votes.ts`, `src/services/voting.service.ts` | `src/db/schema.test.ts`, `src/services/voting-d4.test.ts` |
| Share-link path | Public share link path is `/s/:publicId`. | `src/services/station.service.ts`, `src/shared/schemas.ts` | `src/services/station-contract.test.ts` |
| Start-voting confirmation shape | Warning call accepts no body or `{}`; confirmation requires `{ "confirm": true }`. | `src/controllers/station.controller.ts`, `src/services/station.service.ts` | `src/services/station-contract.test.ts` |
| Close-registration endpoint | Registration phases and close/reopen endpoints are removed. | `src/db/schema/enums.ts`, `src/services/station-lifecycle.ts`, `src/routes/host-stations.ts` | `src/services/station-lifecycle.test.ts`, `src/services/station-contract.test.ts` |
| Station-image privacy | Staging public IDs are host-owned and committed records store public IDs only. | `src/services/cloudinary.service.ts`, `src/db/schema/candidates.ts`, `src/db/schema/polling-stations.ts` | `src/services/cloudinary.service.test.ts`, `src/services/station-contract.test.ts` |
| Legacy data | Legacy beta data is discarded and not migrated. | `src/db/migrations/0009_glossy_morbius.sql`, `src/db/migrations/0010_roster_members.sql` | `src/db/database-lifecycle.test.ts` |
| Tenant boundary | Host accounts own isolated stations. | `src/repositories/station.repository.ts`, `src/services/station.service.ts` | `src/services/station-contract.test.ts` |
| First-beta modes | Restricted and Open modes both ship. | `src/db/schema/enums.ts`, `src/services/station.service.ts`, `src/services/voting.service.ts` | `src/services/station-lifecycle.test.ts`, `src/services/voting-d4.test.ts` |
| Ballot secrecy | Cast-vote rows have no voter/device link or timestamp; no endpoint reconstructs ballots. | `src/db/schema/cast-votes.ts`, `src/services/voting.service.ts`, `src/repositories/voting.repository.ts` | `src/db/schema.test.ts`, `src/services/voting-d4.test.ts` |
| Legacy ballot retention | Legacy beta votes are discarded; separate legal/operational retention remains owner action. | `src/db/migrations/0009_glossy_morbius.sql`, `src/modules/jobs/jobs.repository.ts` | `src/db/database-lifecycle.test.ts` |
| Device and privacy signals | Device signals remain station-scoped/advisory and IP is resolver-derived. | `src/core/client-ip.ts`, `src/services/voting.service.ts`, `src/db/schema/device-records.ts` | `src/core/client-ip.test.ts`, `src/services/client-ip-consumers.test.ts` |
| Voter-row index | Roster uniqueness is station plus lower email. | `src/db/schema/registered-voters.ts`, `src/db/migrations/0010_roster_members.sql` | `src/db/schema.test.ts`, `src/shared/roster/roster.test.ts` |
| Hash representation | Password and voter-token formats are explicit and tested. | `src/shared/crypto/hash-formats.ts`, `src/services/password-hasher.ts`, `src/shared/crypto/token.ts` | `src/shared/crypto/crypto.test.ts`, `src/shared/token/token.test.ts` |
| International phone parsing | Phone parsing and phone fields are removed. | `src/db/schema/registered-voters.ts`, `src/shared/roster/roster.ts` | `src/shared/roster/roster.test.ts`, `src/services/roster.service.test.ts` |
| Malawi phone rule | The Malawi phone rule is removed; roster uses email. | `src/shared/roster/roster.ts`, `src/db/schema/registered-voters.ts` | `src/shared/roster/roster.test.ts` |
| Backend runtime | Cloudflare Workers is the deployed runtime and Express remains the framework. | `src/worker.ts`, `src/app.ts`, `src/server.ts` | `src/app.test.ts`, `src/db/database-lifecycle.test.ts` |
| Hosting and environments | Local/staging/official configuration is supported; exact URLs remain owner action. | `src/config/env.ts`, `wrangler.toml`, `docs/DEPLOYMENT.md` | `src/config/env.test.ts` |
| Node runtime | Node 22 is the required verification baseline. | `.nvmrc`, `package.json` | `docs/verification/toolchain-runtime.md` |
| Neon and Node dependencies | pg and Neon clients support runtime config; deployed smoke remains owner action. | `src/db/node-postgres-client.ts`, `src/db/neon-client.ts`, `src/db/factory.ts` | `src/db/statement-timeout.test.ts`, `docs/verification/database-connectivity.md` |
| Capacity ceiling | 2,500 default and 50,000 design ceiling remain until staging load testing. | `src/config/env.ts`, `src/shared/roster/roster.ts` | `src/config/env.test.ts`, `src/shared/roster/roster.test.ts` |
| Worker platform limits | The owner must measure staging CPU/subrequests. | `src/services/password-hasher.ts`, `src/container.ts` | `docs/verification/password-hash-timing.md` |
| Distributed rate limiting | Cloudflare bindings are soft; per-email lockout/database fallback remain authoritative. | `src/services/rate-limiter.ts`, `src/services/voting.service.ts`, `src/services/host-auth.service.ts` | `src/services/rate-limiter.test.ts`, `src/services/voting-d4.test.ts` |
| Request cancellation | Statement timeout applies to pg/Neon; HTTP 408 does not cancel work. | `src/db/node-postgres-client.ts`, `src/db/neon-client.ts`, `src/middleware/request-timeout.ts` | `src/db/statement-timeout.test.ts`, `src/app.test.ts` |
| Package/advisory decisions | Advisory review remains owner action. | `package.json`, `pnpm-lock.yaml` | `docs/verification/audit-review.md` (to be created by owner audit) |
| Official production release | Official production release and paid hosting remain deferred. | `docs/DEPLOYMENT.md`, `wrangler.toml` | `docs/verification/toolchain-runtime.md` |
| Host email verification and PayChangu | Email verification is configurable; production enforcement and OneKhusa remain owner decisions. | `src/config/env.ts`, `src/services/host-auth.service.ts`, `src/emails/templates/host-verify-email.ts` | `src/services/host-auth.service.test.ts`, `src/controllers/host-auth.integration.test.ts` |
| Stronger voter verification | No independent identity verification is implemented. | `src/services/voting.service.ts`, `src/shared/roster/roster.ts` | `src/services/voting-d4.test.ts`, `src/shared/roster/roster.test.ts` |
| Member-list upload and automatic approval matching | JSON roster upload/manual entry replace approval matching. | `src/services/roster.service.ts`, `src/controllers/roster.controller.ts` | `src/services/roster.service.test.ts`, `src/shared/roster/roster.test.ts` |
| Chichewa and Tumbuka localization | Localization remains deferred. | `src/shared/messages.ts` | `src/shared/message-key-catalog.test.ts` |
| SMS token delivery | Invitations are email-only. | `src/emails/templates/voting-invitation.ts`, `src/services/invitation.service.ts` | `src/services/invitation.service.test.ts`, `src/services/email-dispatcher.test.ts` |
| Custom customization themes | Custom theme system remains deferred. | `docs/project-specification.md`, `docs/api.md` | `src/app.test.ts` |
| Temporary/Pay-Per-Use retention | Temporary/non-premium raw data uses 3–5 days after conclusion; premium archiving remains unchanged. | `src/services/account-lifecycle.ts`, `src/modules/jobs/jobs.repository.ts`, `src/config/env.ts` | `src/services/account-lifecycle.test.ts`, `src/modules/jobs/retention-d9.test.ts` |
