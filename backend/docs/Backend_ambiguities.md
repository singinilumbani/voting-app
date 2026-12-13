# Recorded Ambiguities and Open Decisions

This inventory consolidates ambiguities, unresolved decisions, implementation assumptions, documented contradictions and deferred items recorded in the backend documentation. The Status and Resolution columns are the current register; the implementation logs and API reference are authoritative for the resolved behavior.

Status values are limited to `Resolved`, `Resolved with default (owner may change)`, `Needs owner action`, and `Deferred`.

## Unresolved product and policy decisions

| Area | Recorded ambiguity or decision | Current implementation or assumption | Status | Resolution |
| --- | --- | --- | --- | --- |
| Purge timing | It is unclear whether temporary-account `purge_at` begins at signup/downgrade or after election completion. | The auth implementation initially uses signup/downgrade plus seven days; later election lifecycle logic must update it. | Resolved | `computePurgeAt(account, stations)` is the sole calculation. Active stations keep `purge_at` null; concluded stations use the latest conclusion time plus `RETENTION_DAYS`; abandoned temporary accounts use the abandoned-account setting. |
| Account deletion confirmation | `"DELETE"` is proposed as the typed confirmation string, but no final approved value is recorded. | `"DELETE"` is the implementation choice. | Resolved | Account deletion requires the exact string `DELETE`. |
| Account deletion data | It is unclear whether account deletion must erase cast votes or preserve anonymized aggregates. The general data model requires secret-ballot separation, so any retained aggregate must remain unlinkable. | The implementation transactionally removes account data and does not join or preserve vote choices. | Resolved | Account deletion removes every owned station row, roster/member row, device record, cast vote, email job and activity row in one transaction; no aggregate is retained. |
| Cloudinary cleanup | It is unclear whether deleting temporary account or election records should also remove remote candidate assets. | Database candidate records are deleted, but remote Cloudinary assets are not. | Resolved | Retention, account deletion and DRAFT station deletion call the prefix purge helper; failure is non-blocking and retried. |
| Email provider | The specification leaves the host-email provider open. | Brevo is configurable in the implementation; no provider decision is made in the specification. | Needs owner action | The backend supports console and provider-key-pool dispatch. The owner must choose the production provider, sender identity/domain and current account limits. |
| Password hashing | The Workers-compatible host-password hashing approach and minimum acceptable PBKDF2 work factor are unresolved. | PBKDF2-SHA256 with 5,000 iterations is the conservative beta default. | Resolved with default (owner may change) | New hashes use `PASSWORD_HASH_ITERATIONS`, verification uses stored iterations, and successful login upgrades below the configured value up to `PASSWORD_HASH_MAX_ITERATIONS`. |
| Session lifetime | Host-session lifetime is not specified. | The implementation uses 30 days. | Resolved with default (owner may change) | Absolute host-session lifetime is `SESSION_TTL_DAYS`, default 30. |
| Email-verification-token lifetime | Email-verification-token expiry is not specified. | The implementation expires verification tokens after one hour. | Resolved with default (owner may change) | Email verification tokens expire after `EMAIL_VERIFICATION_TTL_HOURS`, default 24. |
| Strong-password threshold | The specification does not give numeric strong-password requirements. | The implementation uses at least 12 characters. | Resolved with default (owner may change) | Password length is 12–128 characters by default and configurable through `PASSWORD_MIN_LENGTH`/`PASSWORD_MAX_LENGTH`. |
| Signup conflict disclosure | The generic signup collision contract still reveals a duplicate through HTTP 409. It is unclear whether this should be made fully neutral. | The implementation uses a generic conflict message key but retains HTTP 409 for existing-session/signup behavior. | Deferred | Keep generic HTTP 409 for beta; revisit fully neutral signup after production email verification is enabled. |
| Phone blocking semantics | The registration prompt does not say whether blocking a number should immediately reject or revoke its current registration. | Blocking prevents future attempts and leaves the existing registration to explicit reject/revoke actions. | Resolved | Phone blocking and the registration/approval workflow are removed from v4. |
| Raw token privacy interpretation | A response/log privacy requirement conflicts at first reading with signed ballot-session and immediate-results credentials. | Raw voter-token echoing/logging is prohibited; explicitly required signed credentials are returned only in successful responses. | Resolved | Raw voter tokens exist only in encrypted email job payloads and the recipient inbox; they are never logged, stored clear or returned. Signed session/results credentials are separate successful-response credentials. |
| Vote-entry IP threshold | The specification does not define a numeric loose per-IP vote-entry limit. | The beta implementation uses 20 failed attempts per minute per HMAC-hashed IP. | Resolved with default (owner may change) | `RESTRICTED_SIGNIN_PER_IP_PER_MINUTE` defaults to 20 and scales only per-IP limits outside production. |
| Results access-token lifetime | The lifetime of an immediate-results access token is not specified. | A token remains valid while its corresponding voted voter/device record exists. | Resolved | Results access credentials remain valid until the station is archived or purged; no separate expiry is added. |
| Audit pagination and retention | Audit pagination and retention are not defined. | The endpoint returns at most the 500 newest check-in records. | Resolved | Audit is station-wide, default limit 500, maximum 500, with `before` cursor; it reads check-in records only. |
| Abstention percentages | It is not explicitly stated whether category percentages include abstentions. | Abstentions are included in the denominator. | Resolved | Every category includes `abstainCount` and `abstainPercent`; abstentions are in the denominator and candidate percentages plus abstain percentage sum to 100. |
| Load-test rate-limit setup | It is unclear whether the 2,500-voter goal should test production protections or application capacity with staging-only limits/multiple controlled egress IPs. | The load script uses or documents staging-only isolation and counts 429 responses as failures. | Needs owner action | The backend supports `RATE_LIMIT_IP_MULTIPLIER` outside production. The owner must run the v4 staging load test and decide the capacity ceiling. |

## Registration, station, and API contract ambiguities

| Area | Recorded ambiguity or decision | Current implementation or assumption | Status | Resolution |
| --- | --- | --- | --- | --- |
| Registration/status limits | Numeric registration and status rate limits are not defined in the specification. | Beta limits are database-backed and configurable at composition time. | Resolved | Self-registration and status endpoints are removed. Roster import/manual limits are explicit host-hourly settings. |
| Ballot grouping | The cast-vote schema stores one row per category and has no ballot-group identifier. | Integrity counts use `has_voted`; abstentions are counted as null-candidate rows. | Resolved | `cast_votes` remains one row per category selection with no voter/device reference, timestamp or ballot-group ID. |
| Share-link path | The front-end path for a public station share link is not named. | The implementation uses `/station/:publicId` relative to `APP_BASE_URL`. | Resolved | Public share links use `/s/:publicId` relative to `APP_BASE_URL`. |
| Start-voting confirmation shape | The specification warns before start-voting confirmation but does not define the request body. | The implementation uses `{ "confirm": true }`. | Resolved | The warning call has no body or `{}`; confirmation requires exactly `{ "confirm": true }`. |
| Close-registration endpoint | No close-registration endpoint is listed. | The scheduler is assumed to move `REG_OPEN` stations to `REG_CLOSED`; then the host may start voting. | Resolved | Registration phases and close/reopen endpoints are removed; station status is `DRAFT`, `OPEN`, `CLOSED`, `ARCHIVED` or `CANCELLED`. |
| Station-image privacy | Candidate image handling, upload approval, and retained asset behavior are not fully specified. | Cloudinary signed uploads are used; retained remote assets remain a separate cleanup decision. | Resolved | Signed staging uploads are host-owned; committed records store public IDs only; prefix purge is retried independently. |

## Identity, data model, and privacy decisions

| Area | Recorded ambiguity or decision | Status | Resolution |
| --- | --- | --- | --- |
| Legacy data | Existing administrators, positions, candidates, and votes may need migration, export/read-only treatment, or deletion. | Resolved | Beta legacy data is discarded and not migrated. |
| Tenant boundary | It was unclear whether the existing global-admin account could remain or whether host accounts should own isolated stations. | Resolved | One host account owns isolated stations. |
| First-beta modes | It was unclear whether Public Poll or Closed Vote should ship first. | Resolved | Both Restricted and Open modes ship in beta. |
| Ballot secrecy | It was necessary to confirm whether the database must never link voter/device identity to cast choices or store per-vote timestamps. | Resolved | `cast_votes` has no voter/device reference or timestamp and no endpoint groups rows into ballots. |
| Legacy ballot retention | It is unclear what legacy vote data may legally or operationally be retained after the model is replaced. | Needs owner action | Legacy beta votes are discarded; the owner must decide any separate legal or operational retention policy. |
| Device and privacy signals | The UUID, fingerprint/IP hashes, duplicate flags, disclosure, and purge policy required confirmation under Malawi privacy law. | Resolved | Station-scoped disclosed/purged device signals remain advisory; IP is resolver-derived and never a voter identity. |
| Voter-row index | The specification still claims a unique `(polling_station_id, voter_id)` index, while the data model has no `voter_id` column. | Resolved | Roster uniqueness is `(polling_station_id, lower(email))`; no phone index exists. |
| Hash representation | Password and token hash representations and algorithms are not defined in the database module. | Resolved | Passwords use `pbkdf2-sha256$iterations$salt$hash`; voter tokens use station-scoped HMAC hashes. |
| International phone parsing | International input handling is not fully specified beyond generic E.164 display. | Resolved | International phone parsing and phone-number fields are removed from the Restricted roster model. |
| Malawi phone rule | The rule that Malawi national numbers have nine digits and begin with 8 or 9 must be confirmed against the official numbering plan. | Resolved | The phone rule is removed; Restricted roster members use first name, last name and email. |

## Hosting, runtime, and infrastructure decisions

| Area | Recorded ambiguity or decision | Status | Resolution |
| --- | --- | --- | --- |
| Backend runtime | It was unclear whether beta must begin on Workers or may begin on Node if Workers compatibility fails. | Resolved | Cloudflare Workers is the deployed runtime; Express remains the application framework. |
| Hosting and environments | Vercel project, branch, API host, database target, and protection of the live project were not named. | Needs owner action | The backend supports local, staging and official environments; exact production URLs, domains and database targets remain owner configuration. |
| Node runtime | Node 22 verification was outstanding on a host initially providing Node 26. | Needs owner action | The repository requires Node 22. The owner must switch to Node 22 and rerun the verification checklist. |
| Neon and Node dependencies | Neon, `pg`, native integrations, Cloudinary uploads, and password hashing compatibility with Workers were not fully proven. | Needs owner action | Local tests pass; the owner must run the deployed Worker/Neon smoke and Cloudinary account checks. |
| Capacity ceiling | The 50,000 design ceiling and 2,500 free-tier recommendation need load testing. | Needs owner action | The backend retains the 2,500 default and 50,000 design ceiling; staging load-test results are required before changing the recommendation. |
| Worker platform limits | The implementation does not replace HTTP latency with a guarantee of 10 ms CPU or subrequest headroom. | Needs owner action | The owner must inspect staging Worker CPU/subrequest metrics after a paid/free-plan decision. |
| Distributed rate limiting | Cloudflare per-location limiting has eventual-consistency gaps and regional variance. | Resolved | Cloudflare bindings are soft defenses; the per-email lockout and database fallback remain authoritative controls. |
| Request cancellation | HTTP 408 handling does not cancel arbitrary application or database work already in progress. | Resolved | `DB_STATEMENT_TIMEOUT_MS` applies to pg and Neon; HTTP 408 does not cancel application/database work. |
| Package and advisory decisions | Several audit advisories require decision-making about upgrading or replacing dependency paths. | Needs owner action | Run `pnpm audit`, fix patch/minor advisories that pass tests, and record accepted or decision-required advisories. |

## Explicitly deferred features

| Area | Recorded ambiguity or decision | Status | Resolution |
| --- | --- | --- | --- |
| Official production release | Official production release, paid hosting plans, and PayChangu payments remain post-beta until funding is available. | Deferred | No official production release or payment integration is in scope. |
| Host email verification and PayChangu | Host email verification and PayChangu stay post-beta. | Deferred | Email verification implementation exists behind configuration; production enforcement and OneKhusa integration remain owner decisions. |
| Stronger voter verification | Stronger voter verification, such as SMS verification or uploaded-member-list matching, remains deferred. | Deferred | No independent identity verification is implemented. |
| Member-list upload and automatic approval matching | Member-list upload and automatic approval matching remains deferred. | Resolved | JSON roster upload and manual entry replace the old registration/approval workflow. |
| Chichewa and Tumbuka localization | Chichewa and Tumbuka localization remain deferred. | Deferred | No localization implementation is in scope. |
| SMS token delivery | SMS token delivery remains deferred. | Deferred | Invitations are email-only. |
| Custom customization themes | Custom customization themes remain deferred. | Deferred | No custom theme system is in scope. |
| Temporary/Pay-Per-Use retention | The temporary/Pay-Per-Use 7-14 day and Long-Term/Premium retention behavior remains subject to account/election lifecycle implementation. | Resolved | Temporary and non-premium raw data uses `RETENTION_DAYS` 3–5 after election conclusion; premium archiving remains unchanged. |

## Sources

- [FIX-B1 account lifecycle](./implementation-log/FIX-B1-account-lifecycle.md)
- [FIX-B2 password hashing](./implementation-log/FIX-B2-password-hashing.md)
- [FIX-B3 client IP](./implementation-log/FIX-B3-client-ip.md)
- [FIX-B4 station contract](./implementation-log/FIX-B4-station-contract.md)
- [FIX-B5 voting/results contract](./implementation-log/FIX-B5-voting-results-contract.md)
- [FIX-B6 Cloudinary](./implementation-log/FIX-B6-cloudinary.md)
- [FIX-B7 limits/hardening](./implementation-log/FIX-B7-limits-and-hardening.md)
- [SYNC-B1 lifecycle/removals](./implementation-log/SYNC-B1-lifecycle-and-removals.md)
- [SYNC-B2 roster](./implementation-log/SYNC-B2-roster.md)
- [SYNC-B3 email dispatcher](./implementation-log/SYNC-B3-email-dispatcher.md)
- [SYNC-B4 tokens/dispatch/auth](./implementation-log/SYNC-B4-tokens-dispatch-auth.md)
- [SYNC-B5 Cloudinary](./implementation-log/SYNC-B5-cloudinary.md)
- [SYNC-B6 retention/analytics/docs](./implementation-log/SYNC-B6-retention-analytics-docs.md)
- [API reference](./api.md)
- [Verification reports](./verification/)
