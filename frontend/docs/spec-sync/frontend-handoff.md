# Frontend Handoff for the Specification v4 Sync

## Files to refresh

Refresh the frontend copies of `docs/api.md`, `docs/error-keys.md`, `src/shared` contracts and `docs/test-vectors/roster-validation.json` when available.

## Removed screens and endpoints

Remove the self-registration form, registration status page, on-screen token display, approval queue, voter approval/rejection/revoke/reissue/block actions, Estimated Voter Count, registration window, close/reopen registration controls, phone fields and WhatsApp links, Mode A device flags and the mobile-only gate.

Removed endpoints:

- `POST /api/v1/public/stations/:publicId/register`
- `POST /api/v1/public/stations/:publicId/status`
- `GET /api/v1/host/stations/:stationId/voters`
- All approval, bulk, revoke, reissue and block-number voter routes
- `PUT /api/v1/host/stations/:stationId/registration-config`
- `POST /api/v1/host/stations/:stationId/extend-registration`
- `PATCH /api/v1/host/stations/:stationId/voter-cap`

## Renamed statuses

Use `DRAFT`, `OPEN`, `CLOSED`, `ARCHIVED`, `CANCELLED`. Do not send or display `REG_OPEN`, `REG_CLOSED`, `VOTE_OPEN`, or `VOTE_CLOSED`.

Internal modes remain `CLOSED_VOTE` and `PUBLIC_POLL`. Display Restricted (Mode A) and Open (Mode B).

## Roster

Endpoints:

- `GET /api/v1/host/stations/:stationId/roster`
- `POST /api/v1/host/stations/:stationId/roster/import`
- `POST /api/v1/host/stations/:stationId/roster/members`
- `PATCH /api/v1/host/stations/:stationId/roster/members/:memberId`
- `DELETE /api/v1/host/stations/:stationId/roster/members/:memberId`
- `GET /api/v1/host/stations/:stationId/roster/export.csv`

Import request:

```json
{ "rows": [{ "firstName": "Mary", "lastName": "Phiri", "email": "mary@example.com" }] }
```

Partial import response:

```json
{ "stored": 1, "invalid": [{ "index": 1, "errors": ["INVALID_EMAIL"] }] }
```

The maximum import size is 500 rows. The roster limit defaults to 2,500 and is capped at 50,000. Roster writes return `403 errors.roster.locked` outside DRAFT.

## Invitations and sign-in

- `POST /api/v1/host/stations/:stationId/invitations/dispatch`
- `POST /api/v1/host/stations/:stationId/roster/members/:memberId/resend`
- `GET /api/v1/host/stations/:stationId/invitations/status`
- Restricted entry: `POST /api/v1/public/stations/:publicId/vote/enter`

Sign-in request:

```json
{ "email": "mary@example.com", "token": "TK-ABCD-EFGH-JKLM" }
```

Unknown email and wrong token use the same message key. Five failures lock for 15 minutes and ten flag the member.

## Cloudinary

- `POST /api/v1/host/stations/:stationId/uploads/sign`
- `PUT /api/v1/host/stations/:stationId/logo`

Candidate request example:

```json
{ "name": "Candidate", "stagingPublicId": "dev/staging/host-1/draft-1/candidate-1" }
```

Logo request example:

```json
{ "stagingPublicId": "dev/staging/host-1/draft-1/logo" }
```

The maximum upload size is 2 MB. API responses return public IDs, never full image URLs.

## Constants and retention

- `ROSTER_MAX_MEMBERS`: 2,500 default
- `RETENTION_DAYS`: 4 default, accepted range 3–5
- Temporary account and result notice: permanently deleted 3–5 days after the election concludes
- 48-hour warning remains for temporary-account deletion

## New message keys

Roster: `errors.roster.locked`, `errors.roster.notRestricted`, `errors.roster.limitReached`, `errors.roster.rate_limited`, `errors.roster.validation`, `errors.roster.duplicateExisting`, `errors.roster.memberNotFound`, `errors.roster.createFailed`, `errors.roster.notConfigured`, `errors.roster.max_rows`.

Dispatch: `errors.dispatch.closed`, `errors.dispatch.notConfigured`, `errors.dispatch.memberNotFound`, `errors.dispatch.tokenGenerationFailed`.

Voting: `errors.vote.invalidCredentials`, `errors.vote.tokenLocked`, `errors.vote.memberFlagged`, `errors.vote.alreadyVoted`.

Cloudinary: `errors.cloudinary.not_configured`, `errors.cloudinary.candidate_uuid_required`, `errors.cloudinary.signing_failed`, `errors.cloudinary.rename_failed`, `errors.cloudinary.staging_prefix_invalid`, `errors.cloudinary.staging_purge_failed`, `errors.cloudinary.prefix_purge_failed`, `errors.cloudinary.folder_purge_failed`.
