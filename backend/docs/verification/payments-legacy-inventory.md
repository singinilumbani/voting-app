# Legacy Payments Inventory for OneKhusa Migration

Date: 2026-12-12

## What I checked

- Read-only workspace search for PayChangu, OneKhusa, Pay_Changu, verify-payment, `tx_ref`, checkout, webhook and payments.
- Inspected `package.json`, source routes/services/repositories/schema/migrations/tests/environment examples/scripts and documentation.
- Listed implementation logs under `docs/implementation-log/`.
- Ran read-only git history searches for `paychangu`, payment/M14 terms and `src/modules/payments`.
- Did not change application code or create payment integrations.

## Verdict: NOT RUN

M14 was written as a deferred module prompt but was not run. Evidence:

- The build prompt explicitly says M14 is deferred and "do not run during the beta" at `docs/build-prompts/copilot_backend_build_prompts.md:597-605`.
- There is no `docs/implementation-log/M14-payments-email-verification.md` or `M14*` implementation log.
- Git history returned no matching commits for PayChangu, M14/payments/OneKhusa or `src/modules/payments`.
- No payment route, controller, payment service, checkout call, verify call or webhook handler exists in `src/routes`, `src/controllers`, or `src/services`.
- The only runtime payment artifacts are M3 schema/repository/export/deletion remnants: a `payments` table and repository. These are not evidence that M14 ran.

The old PayChangu plan is therefore legacy documentation and a small dormant schema/API repository surface, not an implemented gateway integration.

## Payment inventory

| File / route / table / column / dependency / env | Mentions or provides | Recommendation |
| --- | --- | --- |
| `src/db/schema/payments.ts:1-21` | `payments` table; host, `tx_ref`, status, amount, currency, timestamps | Adapt for OneKhusa by retaining generic receipt fields and adding provider-specific fields only if the new spec requires them |
| `src/db/migrations/0000_adorable_makkari.sql:59-68` | Creates `payment_status` and `payments` table | Keep migration as historical M3; add OneKhusa fields in a new migration, never edit applied migrations |
| `src/db/schema/enums.ts:40-45` | `paymentStatusEnum`: PENDING/SUCCESS/FAILED/CANCELLED | Adapt only if OneKhusa has distinct provider states; retain generic statuses as normalized values |
| `src/db/schema/index.ts:11` | Exports payments schema | Keep |
| `src/repositories/payments.repository.ts:1-20` | Generic CRUD by ID and `tx_ref` | Adapt minimally for OneKhusa transaction lookup/idempotency; do not encode PayChangu behavior |
| `src/repositories/host-auth.repository.ts:214-228` | Includes payments in account export | Adapt if OneKhusa receipts remain exportable; keep account export linkage |
| `src/repositories/host-auth.repository.ts:257-258` | Deletes payments on account deletion | Keep |
| `src/modules/jobs/jobs.repository.ts:340-351` | Deletes payments while deleting temporary accounts | Keep |
| `src/modules/jobs/jobs.repository.ts:510-512` | Finds host payment rows in lifecycle code | Adapt only if plan/payment gate uses the table |
| `src/db/test-helpers.ts:20` | Resets payments table in test database helper | Keep |
| `src/db/migrations/meta/0000_snapshot.json` | Snapshot of M3 payment table | Keep historical snapshot; OneKhusa migration should get a new snapshot |
| `src/db/migrations/meta/0001_snapshot.json` through `0009_snapshot.json` | Snapshots that may carry the payment table forward | Keep; no applied migration edits |
| `src/routes/` | No payment routes found | Add new OneKhusa routes only when the separate integration pack supplies them |
| `src/controllers/` | No payment controller found | Delete no existing code; add OneKhusa controller only in a future module |
| `src/services/` | No payment service or `verify-payment` implementation found | OneKhusa service/adapter is new work |
| `src/middleware/` | No payment or webhook middleware found | Add OneKhusa webhook authentication only in the future integration |
| `wrangler.toml`, `.env.example`, `.dev.vars.example`, `wrangler.jsonc` | No payment environment variables found | Add OneKhusa variables only from the OneKhusa spec; do not invent names |
| `package.json` | No payment SDK or gateway dependency | Keep dependencies; add no payment package without a separate approved dependency decision |
| `src/*.test.ts` and `src/**/*.test.ts` | No payment test file or payment mention found | Delete no tests; add OneKhusa checkout/verification/webhook tests later |
| `docs/project-specification.md:477-558` | PayChangu gateway, checkout, server verification and webhook instructions | Delete or replace with OneKhusa because D12 replaces PayChangu wording |
| `docs/spec-sync/Project_Specification__Malawian_Digital_Vote_Hosting___Analytics_Platform.md:323-377` | Old PayChangu business model and integration best practices | Adapt/replace with OneKhusa after the research pack |
| `docs/build-prompts/copilot_backend_build_prompts.md:597-605` | M14 deferred PayChangu implementation prompt | Keep as historical prompt or mark superseded; do not execute for OneKhusa |
| `docs/legacy-audit.md:129,142` | Says PayChangu was deferred and not implemented | Keep but update with OneKhusa status or mark historical |
| `docs/Backend_ambiguities.md:69-70` | Says PayChangu remains post-beta | Adapt: replace with OneKhusa separate pack/out-of-scope status |
| `docs/spec-sync/v4-delta.md:28,98-99` | D12 replaces PayChangu naming with OneKhusa; no integration in this sync | Keep; it is the authoritative superseding note |
| `docs/spec-sync/backend-plan.md:174-185` | Documents that no PayChangu integration was found | Keep as historical verification; add OneKhusa follow-up |
| `docs/spec-sync/backend-traceability.md:108,138` | Marks OneKhusa payment content out of scope | Keep; this is current v4 traceability |
| `docs/implementation-log/M0-repository-audit.md:42` | PayChangu deferred | Keep as historical module log |
| `docs/implementation-log/M1-backend-tooling.md:31` | PayChantu/PayChangu deferred; no implementation | Keep as historical module log |
| `docs/implementation-log/M5-host-auth.md` | Mentions account behavior, not a payment route | Keep |
| `docs/implementation-log/M3-database-layer.md` | Documents schema including M3 payment table | Keep historical |

## Outbound payment HTTP capability

There is currently no payment-related outbound HTTP request.

No source file contains a PayChangu checkout, verify-payment, mobile-money initialize or webhook call. The only outbound HTTP modules are email providers and Cloudinary:

- Email provider calls: `src/emails/providers.ts:30-68`.
- Legacy Brevo caller: `src/services/email.service.ts:105`.
- Cloudinary rename/admin calls: `src/services/cloudinary.service.ts:120-214`.

There is no payment feature flag or payment environment condition in this backend today. In other words, no payment HTTP request can be made because no payment client or route exists.

## Is the M3 payments table gateway-agnostic?

Partially.

The table is gateway-neutral at the top level: it stores `host_id`, `tx_ref`, normalized `status`, `amount`, `currency`, `created_at` and `updated_at` in `src/db/schema/payments.ts:5-20`. A future OneKhusa adapter can use it as a normalized receipt layer.

Missing fields are noted only, not changed:

- gateway/provider identifier
- provider-specific payment/charge ID
- checkout/session ID
- webhook event ID
- raw provider status
- payment product/fee type
- failure reason
- paid-at timestamp
- refund status/amount
- provider signature verification metadata
- idempotency/key metadata

The unique transaction reference is generic, but it is indexed only on `tx_ref`; OneKhusa may need provider scoping or a provider transaction ID separate from the local reference.

## Leftover PayChangu documentation

The strongest leftovers are:

- `docs/project-specification.md:477-558` and related lines at `:45`, `:52`, `:81`, `:512`, `:542`, `:553-558`.
- `docs/spec-sync/Project_Specification__Malawian_Digital_Vote_Hosting___Analytics_Platform.md:323-377`.
- `docs/build-prompts/copilot_backend_build_prompts.md:597-605`.
- `docs/legacy-audit.md:129,142`.
- `docs/Backend_ambiguities.md:69-70`.

The v4 delta already says OneKhusa replaces the PayChangu wording and no OneKhusa integration was built, at `docs/spec-sync/v4-delta.md:28,98-99`.

## Git history command results

- `git log --all --oneline -i --grep=paychangu`: no matches.
- `git log --all --oneline -i --grep='M14|payments|OneKhusa'`: no matches.
- `git log --all --oneline -- src/modules/payments`: no matches and no such module exists.

## One-sentence conclusion

M14 is not run: only the M3 generic payments table/repository/export/deletion scaffolding remains, no PayChangu or OneKhusa outbound implementation exists, and no payment package, route or environment flag is configured.

## Recommended next action

Start OneKhusa work as a new, separately scoped implementation prompt that defines provider API fields and environment names before code, then adapt or add to `payments` in a new migration and add a service/repository/controller/routes/webhook test set.

Do not reuse the old PayChangu HMAC/checkout endpoints as OneKhusa implementations until the OneKhusa research pack confirms their equivalents.

## Manual work

- Obtain and approve the OneKhusa API research pack.
- Define OneKhusa environment variable names and secret handling.
- Decide whether the generic payments table should be extended or replaced.
- Replace PayChangu wording in v3 docs and build prompts.
- Confirm whether the old M3 `payments` table can be retained for beta and migrated destructively.
