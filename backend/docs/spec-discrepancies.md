# Project Specification Discrepancies

Date: 2026-12-13

This file records differences between the retained v3 copy in [project-specification.md](./project-specification.md) and the implemented v4 backend behavior. The final-state wording below is written as behavior that will be implemented. The specification copy is intentionally not edited here.

| Project-specification location | Implemented behavior | Suggested final-state wording |
| --- | --- | --- |
| Sections 0 and 1 | V4 positioning uses Restricted (Mode A) and Open (Mode B) for non-SRC university societies, churches, SACCOs, award hosts and SMEs. | The platform serves non-SRC university societies, churches, SACCOs, award hosts and SMEs. Restricted (Mode A) maps to `CLOSED_VOTE`; Open (Mode B) maps to `PUBLIC_POLL`. |
| Section 0; sections 4.2–4.5 | Restricted onboarding is host-managed roster entry and JSON upload, with email invitations. | Restricted stations use a host-managed roster of first name, last name and email. The host imports JSON rows or adds members manually, then dispatches invitation emails. |
| Section 0; sections 4.2–4.5 | Registration, approval, rejection, revoke, reissue, block-number and status endpoints are removed. | Restricted roster members are imported or entered by the host. The host may edit or delete roster members only while the station is `DRAFT`; invitations are dispatched by host action. |
| Sections 4.2–4.5 | The station status model is `DRAFT`, `OPEN`, `CLOSED`, `ARCHIVED`, `CANCELLED`. | Station status values are `DRAFT`, `OPEN`, `CLOSED`, `ARCHIVED` and `CANCELLED`. |
| Section 4.3 | Restricted sign-in uses email plus a one-use token; raw tokens are emailed and never returned. | Restricted sign-in accepts email and token. The raw token exists only in the encrypted email job and recipient inbox; the backend stores only a station-scoped HMAC hash. |
| Section 4.3; section 12.2 | Five wrong attempts lock the member for 15 minutes and ten flag it; per-IP limits are separate. | Five wrong Restricted email/token attempts lock the member for 15 minutes and ten flag the member. The per-email lockout is authoritative; per-IP limits are soft defenses. |
| Section 4.4 | Phone-number normalization and phone fields are removed. | Restricted roster members use first name, last name and email. Phone numbers, WhatsApp links and international phone parsing are not part of the v4 contract. |
| Section 4.5 | Approval queue, status, block-number, reissue and related fields are removed. | The host roster shows dispatch status and `has_voted`; it has no approval, rejection, revoke, reissue or block-number fields. |
| Section 4.6 | Open mode is public-link voting with a station-scoped device record and soft duplicate signals. | Open (Mode B) uses the public link and station-scoped device records. Device UUID/fingerprint/IP signals remain soft controls and are not voter identity. |
| Section 4.7 | Ballots are category rows; abstentions are null-candidate rows and no ballot-group ID exists. | One cast-vote row is written per category selection. Abstention uses a null candidate. `cast_votes` has no voter/device reference, timestamp or ballot-group ID. |
| Section 5.2 | Mobile-only gating is removed. | The backend does not expose or enforce a mobile-only station setting. |
| Section 6.3 | Voter email is now the Restricted invitation channel. | Restricted roster invitations are sent by email. Host account verification remains configurable and is not a voter onboarding channel. |
| Section 6.4 | Password policy is 12–128 characters and reset token lifetime is 1 hour. | Host passwords contain 12–128 characters. Password reset tokens expire after `PASSWORD_RESET_TTL_HOURS`, default 1 hour. |
| Section 6.4 | Session lifetime is 30 days absolute and email verification token lifetime is 24 hours. | Host sessions expire after `SESSION_TTL_DAYS`, default 30 days. Email verification tokens expire after `EMAIL_VERIFICATION_TTL_HOURS`, default 24 hours. |
| Section 7.3 | Wizard step 1 contains group details/categories, step 2 candidates, step 3 roster, step 4 dispatch/voting window. | Step 1 captures group details and categories. Step 2 captures candidates. Step 3 manages the Restricted roster. Step 4 dispatches invitations and configures the voting window. |
| Section 7.3 | Public share links use `/s/:publicId` relative to `APP_BASE_URL`. | Public share links use `/s/:publicId` relative to `APP_BASE_URL`. |
| Section 7.3 | Start-voting warning then confirmation is explicit. | A warning call with no body or `{}` returns unsent counts. Confirmation requires exactly `{ "confirm": true }`. |
| Section 7.5 | Audit is station-wide, optional `limit`/`before`, and never reads `cast_votes`. | The audit endpoint is station-wide. It accepts `limit` (default/max 500) and `before` cursor; it reads check-in records only and never reads `cast_votes`. |
| Section 7.5 | Turnout is ballots divided by roster size for Restricted and the ballots counter for Open. | Restricted turnout is `has_voted` roster members divided by roster size. Open mode displays the ballots counter. |
| Section 7.5 | Host analytics and public results share the same leader/tie helper. | A candidate is `isLeader` when it has the highest count. `isTie` is true when two or more candidates share the highest count above zero. |
| Section 7.5 | Abstain counts and percentages are included per category. | Each category includes `abstainCount` and `abstainPercent`. Abstain selections are in the denominator; candidate percentages plus abstain percentage sum to 100. |
| Section 9 | The database uses `registered_voters` roster rows with email, dispatch fields and vote state. | `registered_voters` stores roster identity, station-scoped token hash, dispatch status, `has_voted` and `voted_at`. It has no phone number, approval state or block field. |
| Section 9 | Status values are the v4 five-value model. | Station status values are `DRAFT`, `OPEN`, `CLOSED`, `ARCHIVED` and `CANCELLED`. |
| Section 9 | `cast_votes` has no timestamp or voter/device reference. | `cast_votes` stores only the station, category and candidate/null-abstain selection. It has no timestamp, voter reference, device reference or ballot-group ID. |
| Section 9 | Activity log writes only candidate-added and candidate-edited events. | The activity event enum contains `CANDIDATE_ADDED` and `CANDIDATE_EDITED`; no approval/registration event is written. |
| Section 10 | Backend runtime is Cloudflare Workers with Express and TypeScript. | The backend runs on Cloudflare Workers and Node; Express remains the application framework. |
| Section 10 | The backend has no shared TypeScript package dependency for v4 contracts. | Backend/frontend contracts are shared by copying documented files and test vectors. The apps remain separate. |
| Section 11.1 | Registration duration, estimated voter count and registration cap are removed. | Restricted roster size uses `ROSTER_MAX_MEMBERS`, default 2,500 with a 50,000 design ceiling. No registration window or voter-cap field exists. |
| Section 11.1 | Mobile-only defaults are removed. | No mobile-only setting or gate exists. |
| Section 11.1 | The default Restricted per-IP limit is 20/minute. | `RESTRICTED_SIGNIN_PER_IP_PER_MINUTE` defaults to 20 for Restricted sign-in and vote-entry IP limiting. |
| Section 11.4 | Password hashing uses the beta-safe 5,000 iteration default and 600,000 target. | New host-password hashes use `PASSWORD_HASH_ITERATIONS`, default 5,000. `PASSWORD_HASH_TARGET_ITERATIONS` defaults to 600,000; 600,000 requires a paid Workers plan decision. |
| Section 12.1 | Payment wording is OneKhusa and no integration is built in this sync. | Payment integration is outside the backend v4 sync. OneKhusa wording is the future provider name and remains unverified until a separate research pack. |
| Section 12.2 | Voter token hashing is station-scoped HMAC. | Voter tokens are generated as one-use credentials and stored only as station-scoped HMAC hashes. |
| Section 12.2 | Per-email lockout is authoritative; per-IP limits are soft. | Five failed Restricted attempts lock the member for 15 minutes and ten flag it. Per-IP limits are separate soft controls. |
| Section 12.2 | `cast_votes` is unlinked and has no timestamp. | `cast_votes` has no voter/device reference or timestamp and cannot be joined to a voter. |
| Section 12.3 | Temporary/non-premium raw data purges 3–5 days after election conclusion. | Temporary accounts and non-premium/free stations purge raw data after the latest conclusion time plus `RETENTION_DAYS`, default 4 and allowed range 3–5. |
| Section 12.3 | Long-term/premium archiving remains unchanged. | Long-term/premium stations retain archived data according to the account tier and do not enter the temporary raw-data purge path. |
| Section 12.3 | Account deletion removes all owned data and no aggregate is retained. | Account deletion removes all owned stations, roster rows, devices, cast votes, email jobs and activity rows in one transaction. |
| D8 Cloudinary architecture | Signed uploads are 2 MB maximum and use staging/promotion paths. | Signed upload responses carry `maxBytes: 2097152`. Candidate and logo promotion stores public IDs only. |
| D8 Cloudinary architecture | Environment prefix and upload folder are validated and used in paths. | `CLOUDINARY_ENV_PREFIX` is `dev` or `prod`; `CLOUDINARY_UPLOAD_FOLDER` is the folder root. |
| D8 Cloudinary architecture | Staging purge and election-prefix purge are retryable/non-blocking. | Daily staging purge removes assets older than 48 hours. Retention, DRAFT station deletion and account deletion call prefix purge; failures do not block database deletion. |
| D13 spreadsheet handling | The backend accepts JSON roster rows only. | The frontend parses Excel/CSV. The backend validates JSON rows and adds no spreadsheet library. |
| v4 delta section 4 sentence 1 | Apps remain separate; contracts are shared by copied documented files/test vectors. | Backend and frontend remain separate applications. Contracts are shared by copied documented files and test vectors, not a pnpm workspace package. |
| v4 delta section 4 sentence 2 | `cast_votes` remains non-linkable and timestamp-free. | `cast_votes` has no authenticated-voter reference or timestamp. Ballot secrecy is preserved. |

## Additional implemented decisions

| Project-specification location | Implemented behavior | Suggested final-state wording |
| --- | --- | --- |
| Section 12.2 | The trusted proxy resolver is the only IP derivation point. | `TRUSTED_PROXY` selects `none`, `cloudflare` or `vercel`. Vercel mode validates a shared-secret header and first X-Forwarded-For value; otherwise it falls back to `CF-Connecting-IP`. |
| Section 12.2 | Database statement timeout defaults to 8 seconds. | `DB_STATEMENT_TIMEOUT_MS` defaults to 8,000 ms and is applied to pg and Neon clients. HTTP 408 does not cancel application/database work. |
| Section 12.2 | Password-hash rehash occurs once after successful login when below configured iterations. | Successful login rehashes a lower-iteration stored hash once, silently skips update failure, and never exceeds `PASSWORD_HASH_MAX_ITERATIONS`. |
