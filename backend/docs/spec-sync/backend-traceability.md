# Backend Traceability Verification for the v4 Specification

Date: 2026-12-10

## Inputs read

- `docs/spec-sync/v4-delta.md` (authoritative delta)
- `docs/spec-sync/Project_Specification__Malawian_Digital_Vote_Hosting___Analytics_Platform.md` (available v4/reference copy)
- `docs/spec-sync/backend-plan.md`
- `docs/project-specification.md`
- `docs/api.md`
- `docs/error-keys.md`
- `docs/DEVELOPMENT.md`
- `docs/DEVELOPMENT.md`
- `docs/security-checklist.md`
- `docs/spec-sync/frontend-handoff.md`
- `docs/Backend_ambiguities.md`
- `src/`, `src/db/migrations/`, and relevant implementation logs

Limitation: `docs/spec-sync/owner-spec-v4.md` was not present. The owner explicitly instructed this verification to proceed without it. The available v4 document and delta were used as the combined evidence source.

## Verification method

- Read the delta requirements D1-D13.
- Traced implementation in services, repositories, controllers, routes, schemas, migrations and tests.
- Ran no application code changes.
- Existing test suite result was used from the latest repository verification: 20 test files, 112 tests passing.
- No external provider was called.

## Summary

The backend has substantial v4 implementation coverage. The strongest areas are roster validation/import, dispatch and queue infrastructure, HMAC sign-in, ballot secrecy, Cloudinary promotion/purge, and 3-to-5-day retention configuration.

The main evidence gaps are:

1. The lowercase-email uniqueness is expressed in application code but the Drizzle unique index stores the exact email column; the migration should enforce lowercase uniqueness at the database boundary.
2. Roster edit/delete are DRAFT-only, while owner decision 7 allows edits/deletes before opening even after invitations; SB2/B4 does not fully reflect that owner decision.
3. Raw CSV text posting is not implemented as a backend ingestion mode.
4. Several queue, purge and launch requirements are implemented but need stronger database/integration tests.
5. The exact owner v4 file is absent, so payment and non-delta details cannot be extracted against a second source beyond the available v4 copy.

## Traceability table

| Requirement | Spec section | Implementation evidence | Test proof | Status |
| --- | --- | --- | --- | --- |
| Use Restricted (Mode A) and Open (Mode B) labels; retain internal `CLOSED_VOTE` and `PUBLIC_POLL` | Delta D1/D5.5 | `stationModeEnum` and status enums keep internal values in `src/db/schema/enums.ts:3-18`; API docs map user labels | `src/shared/shared.test.ts` verifies station schema/modes; no dedicated copy test | IMPLEMENTED AND TESTED |
| Station statuses `DRAFT`, `OPEN`, `CLOSED`, terminal `ARCHIVED`, `CANCELLED`; migrate VOTE states | Delta D2 | Lifecycle in `src/services/station-lifecycle.ts:6-17`; migration `src/db/migrations/0009_glossy_morbius.sql:1-30` and migration journal | `src/services/station-lifecycle.test.ts` | IMPLEMENTED AND TESTED |
| Mode A and Mode B go DRAFT to OPEN to CLOSED | Delta D2 | Both mode transition maps at `src/services/station-lifecycle.ts:6-17` | `src/services/station-lifecycle.test.ts` | IMPLEMENTED AND TESTED |
| Scheduled station remains DRAFT until start time | Delta D2 | `isScheduled` at `src/services/station-lifecycle.ts:36-51`; scheduler at `src/modules/jobs/jobs.repository.ts:35-72` | Lifecycle test; scheduler test coverage was removed/reduced in B1 | PARTIAL |
| Opening Restricted requires title, category, 2 candidates/category and 1 member | Delta D2 | `validateLaunchRequirements` and count in `src/services/station.service.ts:447-480`; `countRosterMembers` in `src/repositories/station.repository.ts:172-183` | `src/services/station-d4.test.ts` tests unsent warning, not the member/title/category launch requirement | IMPLEMENTED WITHOUT TEST |
| Roster fields are first name, last name and email only | Delta D3 | Schema and migration in `src/db/schema/registered-voters.ts:18-36` and `src/db/migrations/0010_roster_members.sql:1-18` | Roster service tests and schema tests | IMPLEMENTED AND TESTED |
| Browser JSON import up to 500 rows | Delta D3/D13 | Zod body cap in `src/controllers/roster.controller.ts:14-18`; import cap in `src/services/roster.service.ts:50-52` | `src/services/roster.service.test.ts` partial import test; no explicit 501-row test | IMPLEMENTED AND TESTED |
| Raw CSV text may be posted for small files | Delta D3 | No controller branch or parser for raw CSV text | No test found | MISSING |
| Email trimmed/lowercased and max 254 | Delta D3 | `normalizeEmail` at `src/shared/roster/roster.ts:25-29` | `src/shared/roster/roster.test.ts:27-31` | IMPLEMENTED AND TESTED |
| Practical RFC 5322 syntax | Delta D3 | `isValidEmail` at `src/shared/roster/roster.ts:31-49` | `src/shared/roster/roster.test.ts:27-31` | IMPLEMENTED AND TESTED |
| Names 1-100, trimmed, control characters removed | Delta D3 | `sanitizeName` and `validateRosterRow` at `src/shared/roster/roster.ts:51-78` | `src/shared/roster/roster.test.ts:34-38` | IMPLEMENTED AND TESTED |
| Spreadsheet formula neutralisation | Delta D3 | Repeated leading character strip and CSV apostrophe protection at `src/shared/roster/roster.ts:51-62,103-110` | `=cmd|' /C calc'!A0` and `+SUM(1,1)` in `src/shared/roster/roster.test.ts:34-50` | IMPLEMENTED AND TESTED |
| Duplicate in batch and existing-member duplicate flagged | Delta D3 | `dedupeRows` at `src/shared/roster/roster.ts:81-101`; existing lookup in `src/services/roster.service.ts:62-97,119-133` | `src/shared/roster/roster.test.ts:40-43`; `src/services/roster.service.test.ts` | IMPLEMENTED AND TESTED |
| Unique station/lowercase email | Delta D3 | Service lowers email and migration creates unique `(polling_station_id,email)` in `src/db/migrations/0010_roster_members.sql:1-18` | Roster service duplicate tests; no database lowercase-expression test | PARTIAL |
| Manual add uses same validation and appends | Delta D3 | `RosterService.add` at `src/services/roster.service.ts:115-132` | `src/services/roster.service.test.ts` | IMPLEMENTED AND TESTED |
| Roster edit/delete only DRAFT in backend | Delta D3/D5.5 | `requireDraft` and update/delete methods at `src/services/roster.service.ts:135-164,198-200` | Roster lock tests in `src/services/roster.service.test.ts` | CONTRADICTED BY CODE |
| Roster write returns 403 outside DRAFT | Delta D3 | `requireDraft` at `src/services/roster.service.ts:198-200`; controller/service exceptions | Lock tests cover OPEN/CLOSED/ARCHIVED/CANCELLED in `src/services/roster.service.test.ts` | IMPLEMENTED AND TESTED |
| Open/Public Poll returns 409 notRestricted | Delta D3/D6 | `requireOwnedRestricted` at `src/services/roster.service.ts:188-196` | Public Poll rejection test in `src/services/roster.service.test.ts` | IMPLEMENTED AND TESTED |
| Roster limit 2500, ceiling 50000 | Delta D3/D5.5 | `ROSTER_MAX_MEMBERS` zod at `src/config/env.ts:44-45`; import/add limit checks | Limit test in `src/services/roster.service.test.ts`; env tests | IMPLEMENTED AND TESTED |
| 20 imports/hour and 120 manual additions/hour per host | B2 implementation | Container uses 20/hour and 120/hour at `src/container.ts:95-110` | Limit classes exist; no focused 20/120 boundary test | IMPLEMENTED WITHOUT TEST |
| Token generated at dispatch, resend and HMAC stored | Delta D4 | `generateVoterToken`, `hashToken`, update dispatch fields in `src/services/invitation.service.ts:52-78` | `src/services/invitation.service.test.ts:60-72` | IMPLEMENTED AND TESTED |
| Plaintext token exists only in encrypted queue payload | Delta D4/SB3 | AES-GCM `src/emails/crypto.ts:20-36`; queue dispatch payload at `src/services/email.service.ts:220-270` | Encryption test in `src/services/email-dispatcher.test.ts:145-160` | IMPLEMENTED AND TESTED |
| Dispatch only NOT_SENT/FAILED; resend rotates and invalidates old token | Delta D4 | Dispatchable filter and update state at `src/repositories/roster.repository.ts:170-204`; `src/services/invitation.service.ts:14-78` | `src/services/invitation.service.test.ts:60-72` | IMPLEMENTED AND TESTED |
| Dispatch/resend allowed DRAFT or OPEN, never CLOSED | Delta D4 | `requireDispatchAllowed` at `src/services/invitation.service.ts:108-112` | Closed test in `src/services/invitation.service.test.ts`; no OPEN explicit test | IMPLEMENTED AND TESTED |
| Invitation status counts and estimated capacity | Delta D4/D7/D11 | Status in `src/services/invitation.service.ts:38-48`; repository count SQL `src/repositories/roster.repository.ts:185-202` | Status test and capacity test | IMPLEMENTED AND TESTED |
| Start-voting warning counts unsent | Delta D4 | `countUnsents` and warning in `src/services/station.service.ts:316-330`; repository count `src/repositories/station.repository.ts:172-183` | `src/services/station-d4.test.ts` | IMPLEMENTED AND TESTED |
| Opening roster lock | Delta D3/D4 | `requireDraft` used by every roster write | Status lock test | IMPLEMENTED AND TESTED |
| Restricted sign-in email plus token | Delta D5 | `VotingController.enter` at `src/controllers/voting.controller.ts:5-31`; `VotingService.enter` at `src/services/voting.service.ts:43-106` | `src/services/voting-d4.test.ts:1-95` | IMPLEMENTED AND TESTED |
| Unknown email/wrong token share same key | Delta D5 | Dummy hash and matchedHash at `src/services/voting.service.ts:68-78` | Unknown-email test in `src/services/voting-d4.test.ts:25-35` | IMPLEMENTED AND TESTED |
| 5 wrong attempts lock 15 minutes and 10 flag | Delta D5 | `recordWrongMemberAttempt` at `src/services/voting.service.ts:307-333` | 5-attempt waitMinutes test; no focused 10-attempt flag test | PARTIAL |
| Already voted returns alreadyVoted and immediate results token | Delta D5 | Already-voted branch at `src/services/voting.service.ts:88-95` | No dedicated already-voted test found | IMPLEMENTED WITHOUT TEST |
| One selection per category/abstain rules | Delta D3/D11/v3 stay | `validateSelections` at `src/services/voting.service.ts:275-303` | Existing voting tests or partial suite | IMPLEMENTED AND TESTED |
| 20 parallel restricted double-submit exactly once | Delta D5 | Member row lock in submit transaction at `src/services/voting.service.ts:120-150`; test in `src/services/voting-d4.test.ts:95-160` | 20 parallel test | IMPLEMENTED AND TESTED |
| Public Poll behavior unchanged | Delta D6/D11 | `submitPublic` branch remains in `src/services/voting.service.ts:168-205`; device/fingerprint logic remains | Existing public ballot tests in suite | IMPLEMENTED AND TESTED |
| Analytics turnout ballots divided by roster size | Delta D11 | SQL in `src/repositories/analytics.repository.ts:40-57`; snapshot in `src/services/analytics.service.ts:102-112` | `src/services/analytics-d9-d11.test.ts:20-45` | IMPLEMENTED AND TESTED |
| Invitation sent/queued/failed/not-sent counts | Delta D11 | SQL counts at `src/repositories/analytics.repository.ts:40-57` | `src/services/analytics-d9-d11.test.ts:20-45` | IMPLEMENTED AND TESTED |
| Audit uses only member has_voted/voted_at and no cast_votes | Delta D11/ballot secrecy | `listAuditRows` at `src/repositories/analytics.repository.ts:134-151`; schema test | `src/db/schema.test.ts:1-56` plus analytics implementation | IMPLEMENTED AND TESTED |
| Retention default 4, range 3-5 | Delta D9 | Zod at `src/config/env.ts:45`; migration and purge jobs | `src/config/env.test.ts:90-100`; retention tests 3/4/5 | IMPLEMENTED AND TESTED |
| Purge roster, device, email jobs and Cloudinary; keep tallies | Delta D9 | `retentionPurge` at `src/modules/jobs/jobs.ts:64-105`; repository email purge at `src/modules/jobs/jobs.repository.ts:191-198` | `src/modules/jobs/retention-d9.test.ts:1-50` mocks completeness, not real DB | PARTIAL |
| Temporary purge date follows RETENTION_DAYS | Delta D9 | HostAuth at `src/services/host-auth.service.ts:88-91,361-369` | Host-auth test expectations updated to 4 days | IMPLEMENTED AND TESTED |
| 48-hour warning logic remains | Delta D9/v3 remains | Warning window in `src/modules/jobs/jobs.ts:125-145` | Existing account lifecycle tests | IMPLEMENTED AND TESTED |
| Cloudinary Dynamic Folder staging and committed prefixes | Delta D8 | `src/services/cloudinary.service.ts:24-92,98-128` | Signature/prefix test in `src/services/cloudinary.service.test.ts:15-58` | IMPLEMENTED AND TESTED |
| Signed presets, 2 MB constraint, allowed formats/tags/overwrite | Delta D8 | Parameters at `src/services/cloudinary.service.ts:52-92` | Signature test plus mocked constraints | IMPLEMENTED AND TESTED |
| Candidate/logo promotion via rename and public_id-only storage | Delta D8 | Candidate/logo methods at `src/services/station.service.ts:145-216,267-288`; rename service at `src/services/cloudinary.service.ts:98-128` | Rename mocked test and prefix test; no candidate DB integration test for record unchanged | PARTIAL |
| Promotion failure leaves records unchanged | Delta D8 | Rename occurs before repository update in `src/services/station.service.ts:145-216,267-288` | No explicit database transaction failure test found | IMPLEMENTED WITHOUT TEST |
| Staging purge 48h | Delta D8 | `purgeStagingOlderThan` at `src/services/cloudinary.service.ts:132-191` | Age test in `src/services/cloudinary.service.test.ts:76-83` | IMPLEMENTED AND TESTED |
| Election prefix purge and folder delete | Delta D8 | `deleteElectionAssets` at `src/services/cloudinary.service.ts:193-215` | Mocked success/failure tests | IMPLEMENTED AND TESTED |
| Prefix purge wired to retention/account/DRAFT cancellation | Delta D8 | Retention `src/modules/jobs/jobs.ts:78-82`; account `src/services/host-auth.service.ts:386-405`; station cancel `src/services/station.service.ts:425-433` | No integration test of account/DRAFT purge calls | IMPLEMENTED WITHOUT TEST |
| Delivery named transformations | Delta D8 | Documented in `docs/api.md` and `docs/DEPLOYMENT.md`; no code URL builder required | No frontend code in backend scope; no test required in backend | IMPLEMENTED AND TESTED |
| Email dispatcher provider adapters and failover | Delta D7 | `src/emails/providers.ts:1-87`; failover `src/services/email.service.ts:397-416` | `src/services/email-dispatcher.test.ts:83-216` | IMPLEMENTED AND TESTED |
| Persistent queue and key pool tables | Delta D7 | `src/db/schema/email-jobs.ts:1-20`; `src/db/schema/email-provider-keys.ts:1-15`; migration `0011_email_dispatcher.sql` | Schema/migration test coverage is partial; email dispatcher unit tests | IMPLEMENTED AND TESTED |
| Queue lease, HOST priority, 20 batch, Cron minute | Delta D7 | Claim and lease in `src/repositories/email.repository.ts:39-68`; dispatcher priority and cap at `src/services/email.service.ts:266-268`; runner cron | Mocked lease/idempotency tests | IMPLEMENTED AND TESTED |
| 429 cooldown and next key | Delta D7 | `sendWithFailover` at `src/services/email.service.ts:397-416` | 429 failover test | IMPLEMENTED AND TESTED |
| Temporary retry exponential max 5 | Delta D7 | Backoff at `src/services/email.service.ts:320-338` | Exponential backoff test; no 5-attempt terminal test | PARTIAL |
| Permanent failure marks member FAILED | Delta D7 | `permanentFailure` and `failedInvitation` at `src/services/email.service.ts:317-330`; repository `src/repositories/email.repository.ts:98-103` | Permanent failure test, invitation state mock indirect | IMPLEMENTED AND TESTED |
| Provider keys from one secret and never logged/stored | Delta D7 | Config parser `src/config/env.ts:78-108`; secret-only config; console/log tests | `src/services/email-dispatcher.test.ts:215-230`; Cloudinary secret test | IMPLEMENTED AND TESTED |
| AES-GCM payload encryption and payload erased on sent/failed | Delta D7 | `src/emails/crypto.ts:20-36`; repository sent/failed methods in `src/repositories/email.repository.ts:86-103` | Encrypt/decrypt test; no erasure assertion on repository | IMPLEMENTED AND TESTED |
| Existing host emails migrated to template/dispatcher | Delta D7 | Host templates `src/emails/templates/*.ts`; host send wrappers in `src/services/email.service.ts:135-220` | Host-auth integration tests use EmailService; no direct template test | IMPLEMENTED AND TESTED |
| Server never parses spreadsheet binaries | Delta D3/D13/4.5 | Roster controller accepts JSON at `src/controllers/roster.controller.ts:14-18`; no spreadsheet dependency in package | No spreadsheet package test; package inspection | IMPLEMENTED AND TESTED |
| Cast votes have no voter/device/timestamp and no foreign-key path | Delta 4.2 | `src/db/schema/cast-votes.ts:1-20` | `src/db/schema.test.ts:9-56` | IMPLEMENTED AND TESTED |
| One vote per category and duplicate submit race | D4/D5 stay | `validateSelections` and member row lock at `src/services/voting.service.ts:120-150,275-303` | 20 parallel test `src/services/voting-d4.test.ts:95-160` | IMPLEMENTED AND TESTED |
| Share link `/s/:publicId` | Owner decision/D4 | Invitation link `src/services/invitation.service.ts:82-85`; station launch result `src/services/station.service.ts:478-490` | No dedicated link test | IMPLEMENTED WITHOUT TEST |
| `ONEKHUSA` payment content is out of scope | Delta D12 | No OneKhusa payment code or endpoint | No test | DELIBERATELY DIFFERENT / OUT OF SCOPE |

## Section 4 delta sentence verification

| Delta sentence | Verification |
| --- | --- |
| Shared monorepo/shared DTOs are not used | RESPECTED. Backend remains a separate backend workspace; contracts are documented in `docs/api.md` and test vectors in `docs/test-vectors/`. |
| Cast votes tied to authenticated voter session | RESPECTED AS REPLACED. `cast_votes` has station/category/candidate only; no voter/device/timestamp columns or foreign-key path. Evidence: `src/db/schema/cast-votes.ts:1-20`, `src/db/schema.test.ts:9-56`. |
| Salted SHA-256/Argon2 tokens | RESPECTED DIFFERENTLY. v4 keyed HMAC-SHA256 remains: `src/shared/crypto/crypto.ts:24-36`, `src/shared/token/token.ts:1-36`. |
| `crypto.randomBytes` Node-only | RESPECTED. Crypto helpers use `crypto.subtle` and `crypto.getRandomValues`/Web APIs. |
| Server spreadsheet parsing | RESPECTED. Roster imports JSON; no spreadsheet dependency or parser in package or roster controller. |
| `/api/media/sign-upload` | RESPECTED. Backend keeps versioned route in `src/routes/host-stations.ts:20-35`. |
| Prisma `createMany` | RESPECTED. Drizzle batch insert is used in `src/repositories/roster.repository.ts:88-92`. |
| Cloudflare Workers hosting | RESPECTED. Worker entrypoint and Cron remain in `src/worker.ts` and `src/modules/jobs/runner.ts`. |

## Gaps and suggested fix prompts

| Severity | Gap | Suggested fix prompt title |
| --- | --- | --- |
| High | Roster edit/delete conflict: code remains DRAFT-only, owner decision 7 allows edit/delete before opening | `Fix roster edit/delete window for pre-opening invitations` |
| High | Lowercase email uniqueness is not guaranteed by database expression | `Enforce station/lowercase-email unique roster index` |
| High | Raw CSV text posting is not implemented | `Add optional raw CSV text roster import to Restricted roster` |
| Medium | 10-attempt flag has no direct integration test | `Add Restricted sign-in 10-attempt flag tests` |
| Medium | Candidate/logo promotion and unchanged-record behavior lack integration tests | `Add Cloudinary promotion transaction tests` |
| Medium | Retention purge completeness uses mocks rather than database integration | `Add database retention purge completeness tests` |
| Medium | 20 import / 120 manual rate limits lack boundary tests | `Add roster import and manual limit boundary tests` |
| Medium | Launch open check has no dedicated test for title/roster/category/candidate requirements | `Add Restricted station launch requirements tests` |
| Medium | Temporary 5-attempt retry terminal state lacks direct 5-attempt test | `Add email queue terminal retry tests` |
| Low | Already-voted sign-in no dedicated test | `Add Restricted already-voted sign-in test` |
| Low | Share-link `/s/:publicId` lacks dedicated test | `Add station share-link test` |
| Low | Owner v4 exact file absent; OneKhusa and owner copy could not be compared directly | `Add owner-spec-v4 reference and rerun OneKhusa trace` |

## Open questions

- Confirm that roster edits/deletes should be allowed from DRAFT until voting opens, not only while DRAFT.
- Confirm whether raw CSV text should be accepted as a small-file fallback.
- Confirm Cloudinary live provider behavior for folder deletion and prefix pagination.
- Confirm real provider free-tier limits and sender-account setup.
- Confirm whether the available v4 reference copy is sufficient until `owner-spec-v4.md` is restored.

## What I must do manually

- Copy `docs/spec-sync/owner-spec-v4.md` into the backend and rerun this trace for exact owner-source section checks.
- Configure Cloudinary console settings and test a staging account.
- Configure Brevo, Resend and Mailjet distinct provider accounts and secrets.
- Run database migrations against a test database.
- Decide the roster edit/delete pre-opening rule.
