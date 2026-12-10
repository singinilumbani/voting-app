# Backend Implementation Plan for Specification v4 Delta

Date: 2026-12-10

## Inputs read

- Authoritative delta: `docs/spec-sync/v4-delta.md`
- V3 copy: `docs/project-specification.md`
- API: `docs/api.md`
- Ambiguity register: `docs/Backend_ambiguities.md`
- Reference v4 document available in this workspace: `docs/spec-sync/Project_Specification__Malawian_Digital_Vote_Hosting___Analytics_Platform.md`
- Exact reference `docs/spec-sync/owner-spec-v4.md` was not present.
- `docs/error-keys.md` was not present.
- Migration and Drizzle schema files under `src/db/`
- Backend routes, controllers, services, repositories, jobs, environment, and tests under `src/`

## Executive result

The delta requires a replacement of Closed Vote registration and its approval workflow, not a patch to existing registration fields. The implementation must proceed in three phases:

1. Database and lifecycle/status migration.
2. Roster and email-dispatch services, repositories, and endpoints.
3. Cloudinary, analytics, jobs, API, test, and documentation updates.

No application code was changed for this verification.

## D1-D13 concrete change plan

### D1 - Positioning and copy

- **Affected code:** No backend routing or enum change is required. Any copy-bearing backend strings remain in `src/shared/messages.ts`, `src/services/email.service.ts`, and API message keys.
- **Files/modules:** `src/shared/messages.ts`; host email templates; `docs/api.md`; `docs/README.md` or other backend docs where copy is described.
- **Tables/migrations:** None.
- **Delete:** Internal label assumptions that expose `Closed Vote` or `Public Poll` in user-facing output. Do not rename internal enum values.
- **Add:** Restricted Mode A/Open Mode B labels in UI-facing documentation and DTO copy only; keep `CLOSED_VOTE`/`PUBLIC_POLL`.
- **Risk:** Medium for accidental English text or enum renaming.
- **Tests:** Add/rewrite string-key tests; add assertions that internal enum values remain unchanged.
- **Docs:** Update platform positioning and user-facing copy; note UNIMA context and non-SRC societies.
- **Ordering:** First, but independent of schema migrations.

Evidence: `docs/spec-sync/v4-delta.md` D1 and section 5.5; enum values at `src/db/schema/enums.ts:6-13`; internal mode DTOs at `src/controllers/station.controller.ts:9-16`.

### D2 - Station status model

- **Affected code:** `src/db/schema/enums.ts`, `src/shared/schemas.ts`, `src/db/schema/polling-stations.ts`, `src/services/station-lifecycle.ts`, `src/services/station.service.ts`, `src/modules/jobs/jobs.ts`, `src/modules/jobs/jobs.repository.ts`, `src/repositories/*.ts`, all status checks and tests.
- **Tables/migrations:** `polling_stations.status`; status enum. Remove `REG_OPEN` and `REG_CLOSED`.
- **Migration:** Map `VOTE_OPEN -> OPEN`, `VOTE_CLOSED -> CLOSED`, drop both registration statuses. Preserve `DRAFT`, `ARCHIVED`, `CANCELLED`.
- **Delete:** Registration-window transitions, `close-registration`, `reopen-registration`, `reg_starts_at` and `reg_ends_at` if no other D13/v4 use remains, registration status branches and indexes.
- **Add:** `DRAFT -> OPEN -> CLOSED` lifecycle for both modes; scheduled `DRAFT` remains until scheduler opens. Add checks for title and Mode A roster/category/candidate requirements before opening.
- **Risk:** High due to enum, scheduler, lifecycle, and status-index coupling.
- **Tests:** Rewrite `station-lifecycle.test.ts`, `station.service.test.ts`, `jobs.test.ts`, integration journeys, analytics status tests, and database schema tests.
- **Docs:** Rewrite station lifecycle/API status examples.
- **Ordering:** Migration and enums first; then lifecycle/services/jobs; API last.

Evidence: current enum has both registration and VOTE states at `src/db/schema/enums.ts:6-13`; lifecycle uses `REG_*` at `src/services/station-lifecycle.ts:6-16`; scheduler branches at `src/modules/jobs/jobs.repository.ts:78-130`; status indexes at `src/db/schema/polling-stations.ts:46-56`.

### D3 - Host-managed roster

- **Affected code:** `VoterController`, `VoterService`, `VoterRepository`, `RegisteredVotersRepository`, station and public route wiring.
- **Tables/migrations:** Reshape `registered_voters`; add first/last/email and dispatch/login fields; remove name/phone/approval/registration/device fields. Add unique `(polling_station_id, lower(email))`.
- **Delete:** Self-registration controller/service paths, phone normalization, approval queue, status route, voter-cap/registration-window configuration, registration attempts, block/revoke/approve/reject models.
- **Add:** JSON roster import up to 500 rows, raw CSV small-file posting, manual add, list/edit/delete, formula-injection neutralization, duplicate and row-error validation, 2,500 default/50,000 ceiling.
- **Risk:** High for validation parity, duplicate handling, roster lock, and data migration.
- **Tests:** Delete or rewrite `voter.service.test.ts` and `voter.service.integration.test.ts`; rewrite journey and controller tests. Add dedicated roster validation/repository/integration tests. Retain and extend `shared/phone/normalize-phone.test.ts` only if D6 removal is definitively complete; otherwise delete it.
- **Docs:** Replace Closed Vote registration/approval sections and export shape.
- **Ordering:** Depends on D2 and migration; before D4/D5/D11.

Evidence: current register/status schemas at `src/controllers/voter.controller.ts:8-20`; public routes at `src/routes/host-stations.ts:59-66`; fullName/phone/approval columns at `src/db/schema/registered-voters.ts:20-39`.

### D4 - One-use voting invitations

- **Affected code:** New `EmailDispatcherService`, provider adapters, job/repository modules, voter/roster service, station controller, job runner and worker cron.
- **Tables/migrations:** `registered_voters` fields for HMAC token hash, dispatch state, attempts, failures, login lockout and vote state; new `email_jobs` and `email_provider_keys`.
- **Delete:** Token generation at registration, on-screen token, reissue/revoke routes, approval-dependent token use.
- **Add:** Dispatch at host action, resend, token rotation, queued plaintext handling/deletion policy, 403 roster lock after opening, voter email template and progress.
- **Risk:** Very high for privacy, queue reliability, provider failover, Workers CPU and idempotency.
- **Tests:** New dispatcher/provider/job/resend tests; rewrite host roster and station launch tests.
- **Docs:** Dispatch endpoint and email behavior; free-tier capacity warning.
- **Ordering:** After D3 schema/service foundation; before D5, D9 and D11.

Evidence: current token is generated in `src/services/voter.service.ts:81-137`; current email interface only supports host templates in `src/services/email.service.ts:1-12`; no persistent member email queue exists in `src/db/schema/index.ts`.

### D5 - Email plus token sign-in

- **Affected code:** `VoterService` or new roster voter authentication service, `VotingService`, `VotingController`, voting repository, routes.
- **Tables/migrations:** Use `registered_voters.email`, `voting_token_hash`, login lockout fields and vote state.
- **Delete:** Phone argument and phone-based token matching in `POST vote/enter`; browser/status token flow; approval check.
- **Add:** Enter accepts email and token; unknown email/wrong token use one key; five wrong attempts lock email 15 minutes; ten wrong attempts flag member; token is single-use.
- **Risk:** High privacy/security and lockout consistency.
- **Tests:** Rewrite `voting.service.test.ts` and integration test; rewrite journeys. Delete phone-specific assertions in these files and in `voter.service.test.ts`.
- **Docs:** Replace sign-in request and error contract.
- **Ordering:** After D3/D4; required before station OPEN/D11.

Evidence: current enter has phone normalization and phone/token matching at `src/services/voting.service.ts:46-119`; schema has old `failed_attempts` and `locked_until` at `src/db/schema/registered-voters.ts:27-28`.

### D6 - Remove legacy Mode A features

- **Affected code:** Routes/controllers/services/repositories/schemas/jobs/tests/docs.
- **Tables/migrations:** Drop Mode A-only columns; keep `device_records` for Mode B. Drop legacy approval enum and activity event values if no retained audit use. Do not drop `cast_votes`.
- **Delete:** `/register`, `/status`; self-registration and approval/reissue/revoke/block routes; phone normalizer and WhatsApp fields; Mode A device/fingerprint fields and mobile-only gate; registration window/voter-cap config; legacy list/export/status DTO fields.
- **Add:** Roster lock 403 `errors.roster.locked`.
- **Risk:** Very high for hidden route/service references and test remnants.
- **Tests:** Delete or rewrite all voter registration tests and phone normalizer tests; rewrite app/routes and journeys.
- **Docs:** Remove entire legacy registration/approval API section and mobile-only settings.
- **Ordering:** After D2/D3 schema and service replacements; before final route inventory.

Evidence: public `/register` and `/status` routes at `src/routes/host-stations.ts:61-62`; approval routes at `src/routes/host-stations.ts:44-48`; mobileOnly schema at `src/db/schema/polling-stations.ts:23-26`; phone implementation at `src/shared/phone/normalize-phone.ts`.

### D7 - Email infrastructure

- **Affected code:** Replace `EmailService`/`BrevoEmailService` with `EmailDispatcherService`; provider adapters in a new backend module; `config/env.ts`; container/lifecycle; jobs runner; worker cron.
- **Tables/migrations:** New `email_jobs` and `email_provider_keys` as queues/state. Provider keys remain secret-only.
- **Delete:** Direct host-only Brevo implementation and single-provider env assumptions.
- **Add:** Brevo, Resend and Mailjet adapters, 429/quota cooldown, retry backoff max 5, permanent failures to member FAILED, minute Cron batch, on-demand dispatch, host email priority.
- **Risk:** Very high due provider API differences, worker CPU, secret handling and queue state.
- **Tests:** Rewrite `env.test.ts` and host-auth email integration tests; add provider adapter, dispatcher, key pool, retry, Cron and repository tests.
- **Docs:** Capacity limits and provider pool setup; secret configuration.
- **Ordering:** After D4 table/service design; can be built before D5.

Evidence: current env only console/Brevo at `src/config/env.ts:31-34,82-85`; current Brevo sender at `src/services/email.service.ts:58-96`; Cron jobs at `src/modules/jobs/runner.ts:8-16`.

### D8 - Cloudinary signed media

- **Affected code:** `StationService.signUpload`, `StationController.signUpload`, candidate create/edit, station/host setup, environment config, new Cloudinary rename/purge/retry helpers and jobs.
- **Tables/migrations:** Add `candidates.cloudinary_public_id`; add `stations.group_name`, `stations.logo_public_id`; remove/retain legacy `cloudinary_image_url` only as migration decision.
- **Delete:** Single-folder signing and public URL-only candidate picture model.
- **Add:** Dynamic folder prefixes, signed presets, deterministic public IDs, staging promotion via rename, 2 MB enforcement, 48-hour staging purge, named transformations, prefix purge and retry.
- **Risk:** High due manual provider setup, signed payload correctness and remote cleanup.
- **Tests:** Rewrite `station.service.test.ts`, env tests, journey media tests; add Cloudinary signing/promotion/purge tests.
- **Docs:** Signing endpoint, environment variables and manual owner console setup.
- **Ordering:** After D2 station DRAFT/OPEN lifecycle; independent after D3.

Evidence: signing currently signs one folder at `src/services/station.service.ts:218-233`; candidate stores URL at `src/db/schema/candidates.ts:6-13`; station schema at `src/db/schema/polling-stations.ts:18-36`.

### D9 - Retention

- **Affected code:** `env.ts`, jobs/runner/repository/jobs types, host account lifecycle, Cloudinary purge helper.
- **Tables/migrations:** No direct schema addition. Purge roster, email jobs, token hashes and temporary/long-term-permitted election media per rules.
- **Delete:** 7-day default and 7-14 range, 7/14 retention tests and temporary account assumption.
- **Add:** `RETENTION_DAYS` default 4 bounded 3-5; 48-hour warning; Cloudinary prefix deletion; preserve anonymized tallies and premium archive behavior.
- **Risk:** High for purge ordering and non-deployed migration safety.
- **Tests:** Rewrite `env.test.ts`, `jobs.test.ts`, jobs repository integration behavior.
- **Docs:** Update retention notice and archive text.
- **Ordering:** After D2/D3/D7/D8 schema and queue purge dependencies.

Evidence: 7-14 env range at `src/config/env.ts:43-44` and default 7 at `src/config/env.ts:45`; retention deletes registered voters in `src/modules/jobs/jobs.repository.ts:161-188`.

### D10 - Wizard and launch

- **Affected backward/backend code:** Station create/update, candidate, roster, dispatch and voting-config endpoints; controllers and lifecycle.
- **Tables/migrations:** Uses D2/D3/D4/D8 schema.
- **Delete:** Registration configuration, registration duration, estimated-voter/voter-cap endpoints, close/reopen/extend registration.
- **Add:** Group details with logo; categories and candidates; optional roster; dispatch and voting-window confirmation; automatic roster lock on OPEN.
- **Risk:** High for wizard endpoint sequence and backwards-incompatible station DTO.
- **Tests:** Rewrite station, journey and app integration tests.
- **Docs:** Replace setup-wizard endpoint section.
- **Ordering:** After D2-D8; frontend work is outside this workspace and must be listed as manual/out-of-backend.

Evidence: current wizard backend includes registration config and mobile-only fields at `src/controllers/station.controller.ts:9-31,119-145`; launch/start routes at `src/routes/host-stations.ts:23-31`.

### D11 - Analytics

- **Affected code:** `AnalyticsRepository`, `AnalyticsService`, analytics controller, analytics tests and docs.
- **Tables/migrations:** Roster count replaces approved-voter count. Invitation counts come from member dispatch fields.
- **Delete:** Approved-voter turnout denominator and pending/approved registration counts.
- **Add:** Ballots/roster size; sent/queued/failed counts; preserve leaderboards, ties, audit and CSV.
- **Risk:** Medium for denominator/caching semantics.
- **Tests:** Rewrite `analytics.service.test.ts`, integration journey analytics assertions and schema/integrity tests.
- **Docs:** Update analytics DTO and turnout semantics.
- **Ordering:** After D3/D4/D5.

Evidence: approved voters are used in `src/services/analytics.service.ts:99-105`; repository counts approved in `src/repositories/analytics.repository.ts:43-46`.

### D12 - OneKhusa payment naming

- **Affected code:** Backend has no PayChangu integration. Wording/docs only unless future integration is separately requested.
- **Tables/migrations:** None.
- **Delete:** PayChangu wording in specs/docs; no code integration was found.
- **Add:** OneKhusa naming only, marked unverified.
- **Risk:** Low in backend; wrong if treated as an integration in this sync.
- **Tests:** No behavior test required beyond docs/key consistency.
- **Docs:** Update spec/API payment references.
- **Ordering:** Any phase; integration deferred.

Evidence: v3 copy describes PayChangu as post-beta at `docs/project-specification.md:40`; delta D12 says no integration in this sync.

### D13 - Spreadsheet handling

- **Affected code:** No backend spreadsheet library. Roster controller/service schemas and JSON/csv-text validation.
- **Tables/migrations:** Roster table only.
- **Delete:** Server-side spreadsheet package assumption and phone-list parser.
- **Add:** Client XLSX/XLS/CSV parsing and JSON row submission; backend revalidation and 500-row cap. Raw CSV may be posted for small files.
- **Risk:** Medium for multipart size, formula sanitization and validation message consistency.
- **Tests:** Add controller/service row-validation tests and integration import tests; delete phone parser test only if D6 fully removes the parser.
- **Docs:** Roster import contract, file limits and validation.
- **Ordering:** D3 before D13 backend; frontend parser dependency outside backend scope.

Evidence: delta D13 and D3; no backend spreadsheet library dependency is in `package.json`; current phone parser at `src/shared/phone/normalize-phone.ts`.

## Migration plan

### 1. Status enum and column migration

Create one destructive v4 migration because no deployed data exists.

1. Recreate or alter `station_status` without `REG_OPEN` or `REG_CLOSED`.
2. Update `polling_stations.status`:
   - `VOTE_OPEN -> OPEN`
   - `VOTE_CLOSED -> CLOSED`
   - `REG_OPEN/REG_CLOSED ->` fail or remove; no deployed real data means the new migration may drop them after explicit test-fixture update.
3. Drop status indexes that refer to `REG_OPEN`/`VOTE_OPEN`/`VOTE_CLOSED` and recreate for `OPEN`/`CLOSED`.
4. Drop or retain `reg_starts_at` and `reg_ends_at` only after confirming no D13/v4 reference. V4 keeps scheduled `vote_starts_at`; registration window is removed.
5. Drop `mobile_only`.
6. Drop `voter_cap` and `registration_duration_hours` for D6/D10. Keep them only if a not-yet-approved compatibility period exists; delta removes both.

### 2. `registered_voters` destructive reshape

Before data reshape:

- Drop old indexes and checks for phone, approval, blocked, old token hash, fingerprint and IP.
- Drop old Mode A approval/activity fields: `full_name`, `phone_number`, `approval_status`, `rejection_reason`, `registration_attempts`, `blocked`, `device_fingerprint_hash`, `client_device_uuid`, `ip_hash`, `flag_reason`, `registered_at`, `approved_at`.
- Add:
  - `first_name varchar(100) NOT NULL`
  - `last_name varchar(100) NOT NULL`
  - `email varchar(254) NOT NULL`
  - `voting_token_hash text NULL`
  - `token_dispatched_at timestamptz NULL`
  - `dispatch_status enum/default NOT_SENT`
  - `dispatch_attempts integer NOT NULL DEFAULT 0`
  - `last_dispatch_error text NULL` (message key, not provider prose)
  - `failed_login_attempts integer NOT NULL DEFAULT 0`
  - `locked_until timestamptz NULL`
  - `has_voted boolean NOT NULL DEFAULT false`
  - `voted_at timestamptz NULL`
- Rename existing `failed_attempts` to `failed_login_attempts` or drop/readd it.
- Rename/replace `token_hash` with `voting_token_hash`.
- Keep `has_voted` and `voted_at`, but enforce `voted_at` minute precision.
- Add unique index on `(polling_station_id, lower(email))`, and indexes for token hash and dispatch status.

Because no real database exists, no data preservation SQL for old voter rows is needed; the migration may drop the old table shape and recreate it.

### 3. Station and candidate columns

- Add `candidates.cloudinary_public_id text`.
- Remove or deprecate `candidates.cloudinary_image_url` after all code is migrated.
- Add `polling_stations.group_name varchar(...)` required/used for wizard copy.
- Add `polling_stations.logo_public_id text`.
- Remove `polling_stations.mobile_only`.

### 4. New tables

- `email_jobs`: id, member/recipient reference, station/user context, template/key, priority, encrypted/deleted plaintext token policy, provider, status, attempts, next attempt, sent/failed timestamps, last error key. No secrets or raw provider response in logs.
- `email_provider_keys`: key id and runtime pool state only: provider, display/from metadata, daily limit, sent count, window start, cooldown until, enabled state. API key remains in the single Worker secret, never a database column.

### 5. Enum and table drops

- Drop `approval_status` enum after `registered_voters` and old approval code are removed.
- Remove old `VOTER_APPROVED`, `VOTER_REJECTED`, `VOTER_REVOKED`, `TOKEN_REISSUED`, `VOTER_BLOCKED` activity enum values if no history or export contract needs them.
- Keep `device_records` for Mode B; remove only Mode A references and columns.
- Do not drop `cast_votes`, `categories`, `candidates`, or `polling_stations`.
- No legacy `positions/admin` tables exist in the inspected migration baseline; the migration must not invent such drops.

Evidence: baseline table list and columns at `src/db/migrations/0000_adorable_makkari.sql:1-132`; current registered-voter shape at `src/db/schema/registered-voters.ts:20-39`; current candidate shape at `src/db/schema/candidates.ts:6-13`.

### Migration ordering

1. Add v4 enums/tables and new columns.
2. Destructively reshape old columns and remove old status values.
3. Rebuild Drizzle schema and migration snapshots.
4. Replace repositories/services.
5. Add endpoint and lifecycle tests.
6. Run migrations against test database, then a non-deployed validation database if available.

## Test inventory

### Delete

- `src/shared/phone/normalize-phone.test.ts` - delete when D6 phone support is fully removed.
- `src/services/voter.service.test.ts` - delete as a file and replace with roster-specific unit tests; do not salvage self-registration/approval logic.
- `src/services/voter.service.integration.test.ts` - delete and replace with roster and sign-in integration coverage.

### Rewrite

- `src/app.test.ts` - remove legacy route exposure and validate v4 route registration.
- `src/controllers/host-auth.integration.test.ts` - email delivery now must use the dispatcher/queued priority path.
- `src/controllers/journeys.integration.test.ts` - replace registration/approval journey with roster import, dispatch, roster lock and email sign-in journey.
- `src/db/database.integration.test.ts` - replace voter-cap/status assumptions and add shape constraints.
- `src/db/database-lifecycle.test.ts` - status and retention lifecycle updates.
- `src/db/schema.test.ts` - assert no voter/device link or timestamp in `cast_votes`, roster shape, dispatch state and minute precision.
- `src/config/env.test.ts` - retention 3-5/default 4, roster limit, email pool secret, Cloudinary env prefix/preset settings.
- `src/services/voting.service.test.ts` - email plus token sign-in, no phone, unknown email/wrong token neutrality, lockout.
- `src/services/voting.service.integration.test.ts` - real roster and cast-vote path.
- `src/services/station.service.test.ts` - remove mobileOnly/voter-cap/registration config, add group/logo/cloudinary and launch roster requirements.
- `src/services/station-lifecycle.test.ts` - DRAFT/OPEN/CLOSED for both modes.
- `src/services/analytics.service.test.ts` - roster turnout and dispatch counts.
- `src/modules/jobs/jobs.test.ts` - status transitions, 4-day retention, email queue and Cloudinary purge.
- `src/shared/shared.test.ts` - status and station DTO schemas.
- `src/shared/token/token.test.ts` - dispatch-time token format/HMAC behavior.
- `src/shared/crypto/crypto.test.ts` - retain Web Crypto coverage; remove Node-only assumptions.
- `src/shared/phone/normalize-phone.test.ts` - delete, not rewrite, if D6 is complete.
- `src/services/host-auth.service.test.ts` - account email use of dispatcher; no behavioral roster changes.
- `src/services/rate-limiter.test.ts` - keep IP limiter; rewrite removed phone-bound tests to email/member lockout tests.
- `src/modules/jobs/jobs.test.ts` - add staging/retention cleanup and 48-hour warning coverage.

### Add

- Roster controller validation tests.
- Roster repository unique-email and edit/delete lock tests.
- Roster service batch import, formula sanitization and 2,500/50,000 limit tests.
- Email dispatcher unit and adapter tests for Brevo, Resend and Mailjet.
- Email key-pool saturation/cooldown/retry tests.
- Email job Cron batch and on-demand dispatch tests.
- Dispatch resend and plain-token lifecycle tests.
- Cloudinary signing, rename/promotion and purge tests.
- Migration test for enum/status migration and roster reshaping.
- Section 4 "not implemented as written" invariant tests for Worker/Web Crypto/ballot secrecy.

## Endpoint draft for the new `docs/api.md`

### Retained

All `/api/v1/host/auth/**` endpoints and `/api/v1/health` remain unchanged unless host email delivery is moved behind the dispatcher.

Retained host station structure:

| Method | Path | Auth |
| --- | --- | --- |
| `GET` | `/api/v1/host/stations` | Host session |
| `POST` | `/api/v1/host/stations` | Host session |
| `GET` | `/api/v1/host/stations/:stationId` | Host session |
| `PATCH` | `/api/v1/host/stations/:stationId` | Host session |
| `POST` | `/api/v1/host/stations/:stationId/categories` | Host session |
| `PATCH` | `/api/v1/host/stations/:stationId/categories/:categoryId` | Host session |
| `PUT` | `/api/v1/host/stations/:stationId/categories/order` | Host session |
| `DELETE` | `/api/v1/host/stations/:stationId/categories/:categoryId` | Host session |
| `POST` | `/api/v1/host/stations/:stationId/categories/:categoryId/candidates` | Host session |
| `PATCH` | `/api/v1/host/stations/:stationId/candidates/:candidateId` | Host session |
| `DELETE` | `/api/v1/host/stations/:stationId/candidates/:candidateId` | Host session |
| `POST` | `/api/v1/host/stations/:stationId/uploads/sign` | Host session |
| `POST` | `/api/v1/host/stations/:stationId/launch` | Host session |
| `POST` | `/api/v1/host/stations/:stationId/start-voting` | Host session |
| `POST` | `/api/v1/host/stations/:stationId/cancel` | Host session |
| `GET` | `/api/v1/host/stations/:stationId/analytics/snapshot` | Host session |
| `GET` | `/api/v1/host/stations/:stationId/analytics/audit` | Host session |
| `GET` | `/api/v1/host/stations/:stationId/analytics/export.csv` | Host session |
| `GET` | `/api/v1/host/stations/:stationId/activity-log` | Host session |

Retained public voting:

| Method | Path | Auth |
| --- | --- | --- |
| `POST` | `/api/v1/public/stations/:publicId/vote/submit` | Public; bearer ballot session for Restricted Mode |
| `GET` | `/api/v1/public/stations/:publicId/results` | Public or results bearer token as retained |
| `GET` | `/api/v1/public/stations/:publicId` | None |

### Removed endpoints

| Method | Path | Reason |
| --- | --- | --- |
| `POST` | `/api/v1/public/stations/:publicId/register` | Replaced by host-managed roster |
| `POST` | `/api/v1/public/stations/:publicId/status` | Removed status page |
| `GET` | `/api/v1/host/stations/:stationId/voters` | Legacy approval roster; replaced by roster endpoints |
| `POST` | `/api/v1/host/stations/:stationId/voters/:voterId/approve` | Approval removed |
| `POST` | `/api/v1/host/stations/:stationId/voters/:voterId/reject` | Rejection removed |
| `POST` | `/api/v1/host/stations/:stationId/voters/bulk-approve` | Bulk approval removed |
| `POST` | `/api/v1/host/stations/:stationId/voters/bulk-reject` | Bulk rejection removed |
| `POST` | `/api/v1/host/stations/:stationId/voters/:voterId/revoke` | Revoke removed |
| `POST` | `/api/v1/host/stations/:stationId/voters/:voterId/reissue-token` | Replaced by resend with token rotation |
| `POST` | `/api/v1/host/stations/:stationId/voters/:voterId/block-number` | Phone blocking removed |
| `GET` | `/api/v1/host/stations/:stationId/voters/integrity` | Legacy registration integrity/approval data removed |
| `GET` | `/api/v1/host/stations/:stationId/voters/export.csv` | Replaced or redesigned after roster contract |
| `PUT` | `/api/v1/host/stations/:stationId/registration-config` | Registration window/voter cap removed |
| `PUT` | `/api/v1/host/stations/:stationId/voting-config` | Replace with v4 wizard voting-window contract |
| `POST` | `/api/v1/host/stations/:stationId/extend-registration` | Registration window removed |
| `PATCH` | `/api/v1/host/stations/:stationId/voter-cap` | V4 fixed default/ceiling roster model |

### Changed endpoints

| Method | Path | Draft auth/request/result |
| --- | --- | --- |
| `POST` | `/api/v1/host/stations` | Host session; add `groupName`, mode; remove `mobileOnly`; `CLOSED_VOTE` roster is empty. |
| `PATCH` | `/api/v1/host/stations/:stationId` | Host session; add `groupName`, `logoPublicId`; remove `mobileOnly`, voter/registration controls. |
| `POST` | `/api/v1/host/stations/:stationId/uploads/sign` | Host session; require DRAFT; return signed Cloudinary preset/folder/public ID fields for candidate or branding. |
| `POST` | `/api/v1/host/stations/:stationId/start-voting` / launch contract | Host session; require title, roster >=1 and categories >=2 candidates each for Restricted; show unsent invitation count in confirmation. |
| `POST` | `/api/v1/public/stations/:publicId/vote/enter` | None; Restricted request becomes `{ "email": string, "token": string }` instead of phone plus token. Public Poll behavior remains as built. |
| `POST` | `/api/v1/public/stations/:publicId/vote/submit` | Restricted retains bearer ballot session; no voter reference may be written to `cast_votes`. |

### New endpoints

| Method | Path | Draft auth/request/result |
| --- | --- | --- |
| `POST` | `/api/v1/host/stations/:stationId/roster/import` | Host session; JSON rows up to 500 or small raw CSV body; validates and appends only all-valid rows. |
| `POST` | `/api/v1/host/stations/:stationId/roster/manual` | Host session; `{ firstName, lastName, email }`; append. |
| `GET` | `/api/v1/host/stations/:stationId/roster` | Host session; paginated roster plus dispatch/vote state. |
| `PATCH` | `/api/v1/host/stations/:stationId/roster/:memberId` | Host session; DRAFT only; first/last/email. |
| `DELETE` | `/api/v1/host/stations/:stationId/roster/:memberId` | Host session; DRAFT only. |
| `POST` | `/api/v1/host/stations/:stationId/roster/dispatch` | Host session; queue NOT_SENT/FAILED members; idempotent. |
| `POST` | `/api/v1/host/stations/:stationId/roster/:memberId/resend` | Host session; rotate token and queue until station CLOSED. |
| `GET` | `/api/v1/host/stations/:stationId/roster/dispatch-progress` | Host session; sent/queued/failed counts and capacity notice. |

Draft message keys include `errors.roster.locked`, `errors.roster.limit`, `errors.roster.email_invalid`, `errors.roster.duplicate`, and dispatch failure keys. Exact final names require `docs/error-keys.md` to be created or restored.

## Section 4 checks

1. **pnpm monorepo/shared DTO sentence:** Currently respected for backend planning. The workspace is currently reported by pnpm, but v4 requires the apps to remain separate. No shared DTO implementation exists.
2. **Cast votes tied to authenticated voter session:** Currently respected. `cast_votes` has no voter/device/timestamp columns and `src/db/schema.test.ts` explicitly verifies no foreign-key reachability.
3. **Salted SHA-256/Argon2:** Currently respected. The code uses HMAC keyed token hashing, and v3 `HMAC-SHA256` hash format remains the relevant implementation.
4. **`crypto.randomBytes`:** Check in code is needed, but inspected service code uses Web Crypto helpers. Search found no service-level crypto.randomBytes usage; Node-only APIs must remain outside runtime-portable modules.
5. **Server-side `.xlsx`/`.xls`:** Currently respected. No spreadsheet parser or binary spreadsheet package was found.
6. **POST `/api/media/sign-upload`:** Currently respected. The route remains `/api/v1/host/stations/:id/uploads/sign`.
7. **Prisma `createMany`:** Currently respected. Repositories use Drizzle batch APIs/inserts; no Prisma createMany was found.
8. **Node compute backend:** Currently respected. Cloudflare Worker entrypoints and Express-on-Workers structure remain, with Node only in `src/server.ts` startup.

Evidence:
- Secret-ballot test at `src/db/schema.test.ts:9-56`.
- Web Crypto implementation under `src/shared/crypto/crypto.ts`.
- Versioned signing route at `src/routes/host-stations.ts:25`.
- Worker entrypoints at `src/worker.ts` and `src/server.ts`.

## Open questions (maximum 10), using confirmed delta defaults

1. **Destructive migration:** Default yes - no deployed database exists. Continue with destructive v4 migration.
2. **Roster limit:** Default 2,500, design ceiling 50,000. Use `ROSTER_MAX_MEMBERS=2500`.
3. **Allow-abstain:** Default stays enabled in station wizard and ballot validation.
4. **Mobile-only gate:** Default removed completely.
5. **Internal enum names:** Default keep `CLOSED_VOTE` and `PUBLIC_POLL`.
6. **Retention:** Default 4 days, allowed 3-5.
7. **Member edit/delete:** Default allowed before `DRAFT`/not-OPEN? The delta says edit/delete only while DRAFT by default and a host can edit/delete before voting opens; owner decision 7 says host can edit/delete before voting opens even after invitations. This appears implementation-dependent and must be decided explicitly in implementation.
8. **Email pool:** Default Brevo, Resend and Mailjet.
9. **Backend host:** Default Cloudflare Workers.
10. **Cloudinary root:** Default `voting-app` below `{env}/...` prefixes.

No additional open questions should block report completion. The changed-member rule in question 7 has a potential conflict between D3 and owner decision 7 and should be resolved before implementation.

## What must be done manually

- Copy or restore `docs/spec-sync/owner-spec-v4.md` as the exact owner reference if required.
- Create or restore `docs/error-keys.md`; it is absent.
- Add migration and run the test database migrations.
- Configure Brevo, Resend and Mailjet provider accounts and one Worker secret JSON pool.
- Configure Cloudinary Dynamic Folder Mode, two signed presets, named transformations and Strict Transformations.
- Disable unsigned Cloudinary uploads and automatic backup.
- Configure Cron Trigger every minute.
- Configure `ROSTER_MAX_MEMBERS`, `RETENTION_DAYS`, `CLOUDINARY_ENV_PREFIX` and provider secret values.
- Implement frontend roster parser and wizard changes outside this backend workspace.

## Changes needed outside backend

- Frontend code and frontend docs are outside scope; no frontend files were edited.
- The existing worktree also contains an unrelated frontend rename/copy pair for `docs/spec-sync/spec_v4_delta.md -> docs/spec-sync/v4-delta.md`. It was not created or altered by this verification.
- Frontend implementation needed for D1, D3, D8, D10, D13 and dispatch UI.

