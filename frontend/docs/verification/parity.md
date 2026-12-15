# Frontend API and shared-utility parity

- Date: 2026-12-13
- Scope: read-only frontend verification. No application code was changed.
- Workspace: frontend application only.
- Branch checked: `fix/ambiguity-fixes`.

## What was checked

- Checked whether `docs/api-reference.md`, `docs/reference/api.md`, and `docs/reference/backend-shared/` exist.
- Compared the two API reference files by SHA-256 and read their current/retired status.
- Searched code, scripts, Copilot-rule locations, docs, and implementation logs for which API reference is referred to.
- Read `src/lib/api` clients and Zod schemas.
- Read `src/lib/shared` token, crypto, roster, constants, schema, and index modules.
- Searched `src/` for phone/token/crypto/roster implementations outside `src/lib/shared`.
- Ran the token, crypto, and roster vector tests with `pnpm`.
- Did not read or copy any backend file.

## One-sentence conclusion

The current API reference is `docs/api-reference.md`, but the frontend has endpoint/schema gaps, and backend shared-utility parity cannot be proved because `docs/reference/backend-shared/` is missing.

## API reference inventory

Both files exist:

- `docs/api-reference.md`
- `docs/reference/api.md`

They are **not identical**:

- `docs/api-reference.md` SHA-256: `EBF77D70404636341A6D3C3BBFBE1C9DF5F05C378434FDD2629F7748D0484CD0`
- `docs/reference/api.md` SHA-256: `08DE300753C07A58480E83C4678F157B90C4B98CAD79CCB9482B44650DD67AE1`

The current contract is `docs/api-reference.md`:

- `docs/reference/api.md:3-5` says it is a retired v3 copy and links to `../api-reference.md`.
- `docs/README.md:5-7` lists `docs/api-reference.md` as the refreshed v4 API reference.
- `docs/DEVELOPMENT.md:113-114` links to `./api-reference.md`.
- `docs/implementation-log/SYNC-F5-analytics-e2e-cleanup.md:56` says the stale v3 `docs/reference/api.md` body was replaced by a pointer to `docs/api-reference.md`.
- `docs/Frontend_ambiguities.md:26` says `docs/api-reference.md` is the refreshed current contract and `docs/reference/api.md` is obsolete.

Historical references:

- Older F2/F4/F5/F6/F7/F8 logs say `docs/reference/api.md` was the available contract at that time.
- `docs/spec-sync/frontend-plan.md:13-18` is also historical: it says `docs/api-reference.md` was absent and `docs/reference/api.md` was present.
- `docs/implementation-log/F12-remaining-screens.md:34-35` says OneKhusa endpoints were absent from `docs/reference/api.md`; this is historical and not a current API-contract decision.

Code and scripts:

- `src/lib/api` contains no direct reference to either documentation file.
- The scripts searched do not read or validate either API reference.
- The API clients and Zod schemas are the executable contract.

Copilot rules:

- No `.github/copilot-instructions.md`, `AGENTS.md`, or other Copilot instruction file exists in this frontend workspace.
- Therefore no frontend Copilot rules file currently points to either API reference.

## Backend shared utilities

### STOP: backend shared copy is missing

`docs/reference/backend-shared/` does **not** exist.

The backend-copy comparison cannot be completed. The backend copy always wins, so no current frontend shared utility should be declared parity-equivalent until this copy is supplied.

Manual copy command, to run from the repository root, not from the frontend workspace:

```powershell
Copy-Item backend\src\shared frontend\docs\reference\backend-shared -Recurse
```

This is a manual step outside the frontend workspace. It was not run.

### Current frontend shared module inventory

Current `src/lib/shared` files:

- `constants.ts`
- `crypto.ts`
- `index.ts`
- `roster.ts`
- `schemas.ts`
- `station-constants.ts`
- `token-normalizer.ts`

The frontend's token/crypto/roster behavior is implemented in:

- `src/lib/shared/constants.ts`
- `src/lib/shared/token-normalizer.ts`
- `src/lib/shared/crypto.ts`
- `src/lib/shared/schemas.ts`
- `src/lib/shared/roster.ts`
- `src/lib/shared/index.ts`

Because the backend copy is missing, there is no file-by-file or function-by-function backend comparison and no backend-wins verdict for individual differences.

### Token and crypto behavior

Current frontend behavior:

- `TOKEN_PREFIX = "TK"`, `TOKEN_LENGTH = 12`, `TOKEN_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"` (`constants.ts:5-7`).
- `normalizeTokenInput()` removes whitespace/hyphens, strips an explicit `TK-` prefix or a leading `TK` when the length is 14, maps `O` to `0`, maps `I`/`L` to `1`, rejects invalid characters, and requires length 12 (`token-normalizer.ts:24-37`).
- `formatTokenInput()` formats the normalized compact body into `TK-XXXX-XXXX-XXXX` (`token-normalizer.ts:40-58`).
- `generateVoterToken()` uses `crypto.getRandomValues()` and formats 12 characters (`token-normalizer.ts:61-67`).
- `sha256Hex()`, `hmacHex()`, `hashToken()`, `hashIp()`, `hashFingerprint()`, Base64URL encoding/decoding, and password-hash formatting/parsing are in `crypto.ts:8-111`.
- `PASSWORD_HASH_ALGORITHM = "pbkdf2-sha256"` (`constants.ts:8`).

Vector result:

- `pnpm exec vitest run src/lib/shared.test.ts src/lib/shared/roster.test.ts`
- 2 test files passed, 4 tests passed.
- Token-normalizer vectors, SHA-256/HMAC/hash/Base64URL/password-hash vectors, and roster validation vectors all passed.

No backend copy was available to determine whether these functions match the backend exactly.

### Roster validation behavior

Current frontend behavior:

- `normalizeRosterRow()` trims/lowercases email, removes repeated leading formula prefixes from names, removes control characters, collapses whitespace and trims (`roster.ts:21-50`).
- `validateRosterRow()` checks missing/too-long names, missing/invalid email, and returns normalized row plus errors (`roster.ts:52-70`).
- The roster vector test passed (`src/lib/shared/roster.test.ts:17-42`).

This module is the v4 roster validation replacement. Its exact backend parity remains unverified because `docs/reference/backend-shared/` is missing.

### Imports and reimplementation

Current `src/lib/shared` imports:

- `schemas.ts` imports external `zod` (`schemas.ts:1`).
- `crypto.ts`, `token-normalizer.ts`, `roster.ts`, `constants.ts`, and `index.ts` use relative internal imports only.
- Tests import `node:fs/promises`, `node:path`, and Vitest.

The prompt's "imports nothing from outside itself" is therefore **not fully satisfied**:

- Runtime `schemas.ts` imports `zod` from outside `src/lib/shared`.
- The shared tests import Node/Vitest outside the module.
- No shared runtime module imports another frontend module outside `src/lib/shared`.

No frontend reimplementation of token or crypto logic was found outside `src/lib/shared`:

- `RestrictedSignIn.tsx:12,70` imports `normalizeTokenInput` from `@/lib/shared`.
- `CodeField.tsx:9-12,39-65` imports `formatTokenInput` and `normalizeTokenInput` from `@/lib/shared`.
- `src/lib/shared.test.ts` is the only vector consumer for token/crypto.

No phone utility or phone vector was found in `src`:

- Search for `phone-normalizer`, `use-phone-list`, `PhoneField`, `normalizePhone`, and `phoneNormalizer` returned no matches.
- `src/lib/shared/constants.ts` still contains `MALAWI_COUNTRY_CODE` and `MALAWI_MOBILE_PREFIXES` (`constants.ts:1-2`). These are legacy phone constants, not parity differences for this comparison.

The v4 sync has therefore removed the phone utility module/vectors from the current frontend. They should not be counted as parity differences.

## API client vs current API reference

### Endpoints in the current API reference but missing from `src/lib/api`

| Method and path | Evidence | Result |
|---|---|---|
| `GET /api/v1/health` | Current reference `docs/api-reference.md:13`; no health client in `src/lib/api` | **Missing from frontend client** |
| `DELETE /api/v1/host/stations/:stationId` | Current reference `docs/api-reference.md:56`; `stationsApi` has no delete-station method | **Missing from frontend client** |

### Endpoints in `src/lib/api` but missing from the current API reference

| Method and path | Evidence | Result |
|---|---|---|
| `GET /api/v1/host/stations/:stationId/activity-log` | `src/lib/api/stations.ts:77-81`; current reference has an activity-log section but no endpoint table entry | **Missing from current reference** |
| `GET /api/v1/host/billing/status` | `src/lib/api/billing.ts:8-13`; current reference has no billing endpoint | **Missing from current reference** |

### Endpoint parity

The following current-reference endpoint groups are represented by frontend clients:

- Host auth: signup, login, logout, me, forgot-password, reset-password, verify-email, profile, change-password, change-tier, export-data, account deletion.
- Host stations: list, create, get, update, category create/update/order/delete, candidate create/update/delete, voting-config, launch, start-voting, cancel.
- Roster: list, import, add, update, delete, CSV export.
- Invitations: dispatch, resend, status.
- Cloudinary: sign and logo promotion.
- Public station/voting: get config, enter, submit, results.
- Analytics: snapshot, audit, CSV export.

The frontend client also uses the public station endpoint through both browser and server fetch (`src/lib/api/public-station-config.ts:8-22`).

### Zod/request/response field differences

| Endpoint / area | Difference | Assessment |
|---|---|---|
| `POST /api/v1/host/stations` | Current reference says `description?` as a string; `stationCreateSchema` allows `description: string | null` (`stations.ts:20-27`). | Client is more permissive than the reference. Confirm whether null is an approved backend value. |
| `PATCH /api/v1/host/stations/:stationId` | Current reference says `description?`; client update schema also allows null. | Same nullability gap. |
| Station and public station responses | Current reference defines statuses `DRAFT`, `OPEN`, `CLOSED`, `ARCHIVED`, `CANCELLED`; `stationSchema` and `publicStationResponseSchema` use `status: z.string()` (`schemas.ts:40-61`, `75-90`). | Client does not enforce the documented status enum. |
| `POST /api/v1/host/stations/:stationId/start-voting` | Current reference warning response includes `pendingCount` and `unsentCount`; `startVotingResponseSchema` has `pendingCount` only (`schemas.ts:267-284`). | Client drops/does not type `unsentCount`; frontend warning code uses `pendingCount`. |
| `POST /api/v1/host/stations/:stationId/invitations/dispatch` | Current reference table says `{ notSent, queued, sent, failed, queued }` (duplicate `queued`); client schema has `queuePending?: boolean` and no `queuePending` in the reference (`schemas.ts:228-235`). | Reference appears malformed/ambiguous. Backend contract must decide whether `queuePending` is valid. |
| `GET /api/v1/host/stations/:stationId/analytics/audit` | Current reference documents query `limit=500` and `before=<ISO voted_at cursor>`; `analyticsApi.audit(stationId)` accepts no query parameters (`analytics.ts:20-25`). | Client cannot request pagination/cursor fields documented by the reference. |
| Analytics snapshot | Current reference says `turnoutPercent`, `abstainCount`, and `abstainPercent` are included; `analyticsSnapshotSchema` has no `turnoutPercent` or `abstainCount`/`abstainPercent` fields (`schemas.ts:78-126`). The schema uses `.passthrough()`, so unknown fields are accepted but not typed. | Frontend calculates turnout and uses `abstentions`, so the documented fields are not consumed. |
| `POST /api/v1/host/stations/:stationId/uploads/sign` | Current reference response has `cloudName`, `apiKey`, `timestamp`, `signature`, `publicId`, `assetFolder`, `uploadPreset`, `maxBytes`; client schema also accepts optional `folder` (`schemas.ts:239-251`). | Client accepts an extra `folder` field not documented by the current reference. |
| `POST /api/v1/public/stations/:publicId/vote/submit` | Current reference says body `{ selections, deviceUuid?, fingerprintHash? }`; client sends `{ selections, ...pollDetails }` and validates UUID device ID (`voting.ts:37-57`). | Matching, except the frontend's `fingerprintHash` is only a string, while the reference does not specify a format. |
| Host DTO | Current reference's host auth section is concise and does not define a full plan enum; `hostDtoSchema` accepts `plan: z.string()` (`schemas.ts:3-12`). | No enum mismatch can be proven. The `PAYMENT_REQUIRED` assumption remains a frontend assumption. |

### API-reference-only/current-contract gaps

- The current reference documents `DELETE /api/v1/host/stations/:stationId`, but the frontend has no client method.
- The current reference documents `GET /api/v1/health`, but the frontend has no health client.
- The current reference does not document `GET /api/v1/host/stations/:stationId/activity-log`, although the frontend client uses it.
- The current reference does not document `GET /api/v1/host/billing/status`, although the frontend client/mocks use it.

## Recommended next action

1. Have the user copy `backend/src/shared` to `docs/reference/backend-shared` using the manual command above.
2. Re-run this parity check with the backend copy as the winning authority.
3. Resolve the current API-reference gaps:
   - add a frontend delete-station client, or remove/document why the endpoint is intentionally unused;
   - decide whether `GET /api/v1/health` needs a typed client;
   - add `activity-log` to `docs/api-reference.md`, or remove the client if the endpoint is not current;
   - add the approved billing endpoint/schema to `docs/api-reference.md`, or remove the F12 placeholder client/mocks.
4. Resolve field mismatches:
   - status enum enforcement;
   - `unsentCount`;
   - dispatch `queuePending` vs malformed `queued` response;
   - analytics audit cursor/pagination;
   - analytics `turnoutPercent` and abstain count/percent fields;
   - nullable station description;
   - upload `folder`.
5. Keep `docs/api-reference.md` as the current authority. Treat `docs/reference/api.md` only as a retired v3 pointer.

## Manual steps

- Copy `backend/src/shared` to `docs/reference/backend-shared` from the repository root.
- Supply the backend shared-copy version and rerun the file/function comparison.
- Confirm the current backend contract for the field differences listed above.
- Decide whether `GET /api/v1/health`, delete-station, activity-log, and billing status belong in the current API reference/client.
- Rerun `pnpm exec vitest run src/lib/shared.test.ts src/lib/shared/roster.test.ts` after any shared-module change.

## Command evidence

Read-only commands/results with secrets removed:

- `git branch --show-current` -> `fix/ambiguity-fixes`
- `git status --short` -> only `?? docs/verification/` before report creation
- SHA-256 comparison -> `docs/api-reference.md` and `docs/reference/api.md` are not identical
- `pnpm exec vitest run src/lib/shared.test.ts src/lib/shared/roster.test.ts` -> 2 files passed, 4 tests passed
- `git status --short --untracked-files=all` after report creation -> existing `docs/verification/payments-legacy-inventory.md` plus `docs/verification/parity.md`
- A status-path check confirmed no path starts with `../`.

## Changes needed outside frontend

- Manual copy: `backend/src/shared` -> `docs/reference/backend-shared` from the repository root.
- Backend contract: confirm the field differences and endpoint presence listed above.
- No backend file was read or changed.
