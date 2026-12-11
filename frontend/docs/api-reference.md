# Backend API reference

All JSON errors use:

`{ "error": { "key": string, "params"?: object, "requestId": string } }`

Host authentication uses the `host_session` HttpOnly cookie. Internal mode values remain `CLOSED_VOTE` and `PUBLIC_POLL`; user-facing names are Restricted (Mode A) and Open (Mode B).

## Health

| Method | Path | Auth | Response |
| --- | --- | --- | --- |
| `GET` | `/api/v1/health` | None | `{ "status": "ok", "env": "...", "time": "..." }` |

## Host authentication

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| `POST` | `/api/v1/host/auth/signup` | None | Host signup |
| `POST` | `/api/v1/host/auth/login` | None | Host login |
| `POST` | `/api/v1/host/auth/logout` | Optional host session | Clears host session |
| `GET` | `/api/v1/host/auth/me` | Host session | Current host |
| `POST` | `/api/v1/host/auth/forgot-password` | None | Neutral response |
| `POST` | `/api/v1/host/auth/reset-password` | None | Single-use reset |
| `GET` | `/api/v1/host/auth/verify-email` | None | Email verification |
| `PATCH` | `/api/v1/host/auth/profile` | Host session | Profile update |
| `POST` | `/api/v1/host/auth/change-password` | Host session | Password change |
| `POST` | `/api/v1/host/auth/change-tier` | Host session | Temporary/long-term tier |
| `POST` | `/api/v1/host/auth/export-data` | Host session | Account export |
| `DELETE` | `/api/v1/host/auth/account` | Host session | Permanent account deletion |

## Host stations

All station endpoints require `host_session` and ownership.

Statuses: `DRAFT`, `OPEN`, `CLOSED`, `ARCHIVED`, `CANCELLED`.

| Method | Path | Request | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/v1/host/stations` | Query `filter`, `search` | Host stations |
| `POST` | `/api/v1/host/stations` | `{ name, description?, mode, resultsVisibility?, allowAbstain }` | Creates `DRAFT`; no mobile-only or voter-cap fields |
| `GET` | `/api/v1/host/stations/:stationId` | None | Station, categories and candidates |
| `PATCH` | `/api/v1/host/stations/:stationId` | `{ name?, description?, resultsVisibility?, allowAbstain? }` | DRAFT only |
| `POST` | `/api/v1/host/stations/:stationId/categories` | `{ title }` | DRAFT |
| `PATCH` | `/api/v1/host/stations/:stationId/categories/:categoryId` | `{ title }` | DRAFT |
| `PUT` | `/api/v1/host/stations/:stationId/categories/order` | `{ categoryIds: UUID[] }` | DRAFT |
| `DELETE` | `/api/v1/host/stations/:stationId/categories/:categoryId` | None | DRAFT |
| `POST` | `/api/v1/host/stations/:stationId/categories/:categoryId/candidates` | `{ name, stagingPublicId? }` | DRAFT |
| `PATCH` | `/api/v1/host/stations/:stationId/candidates/:candidateId` | `{ name?, stagingPublicId? }` | DRAFT |
| `DELETE` | `/api/v1/host/stations/:stationId/candidates/:candidateId` | None | DRAFT |
| `PUT` | `/api/v1/host/stations/:stationId/voting-config` | `{ startMode, startsAt?, durationMinutes? }` | DRAFT |
| `POST` | `/api/v1/host/stations/:stationId/launch` | None | DRAFT launch |
| `POST` | `/api/v1/host/stations/:stationId/start-voting` | First `{}`, then `{ "confirm": true }` | Warning includes unsent invitation count |
| `POST` | `/api/v1/host/stations/:stationId/cancel` | `{ confirm?: "CANCEL" }` | OPEN cancellation requires confirmation |

Opening Restricted stations requires a title, at least one category with two candidates, and at least one roster member.

## Restricted roster

| Method | Path | Request | Response |
| --- | --- | --- | --- |
| `GET` | `/api/v1/host/stations/:stationId/roster` | Query `search`, `dispatchStatus`, `hasVoted`, `page`, `pageSize` | Paginated members and counts |
| `POST` | `/api/v1/host/stations/:stationId/roster/import` | `{ rows: RosterRow[] }`, maximum 500 | `{ stored, invalid: [{ index, errors }] }` |
| `POST` | `/api/v1/host/stations/:stationId/roster/members` | `{ firstName, lastName, email }` | `{ member }` |
| `PATCH` | `/api/v1/host/stations/:stationId/roster/members/:memberId` | `{ firstName, lastName, email }` | `{ member }` |
| `DELETE` | `/api/v1/host/stations/:stationId/roster/members/:memberId` | None | `204` |
| `GET` | `/api/v1/host/stations/:stationId/roster/export.csv` | None | Safe CSV with names, email, dispatch status and has_voted |

Roster writes return `403 errors.roster.locked` outside `DRAFT`. Public Poll stations return `409 errors.roster.notRestricted`.

## Invitations

| Method | Path | Request | Response |
| --- | --- | --- | --- |
| `POST` | `/api/v1/host/stations/:stationId/invitations/dispatch` | None | `{ notSent, queued, sent, failed, queued }` |
| `POST` | `/api/v1/host/stations/:stationId/roster/members/:memberId/resend` | None | `{ memberId, status: "QUEUED" }` |
| `GET` | `/api/v1/host/stations/:stationId/invitations/status` | None | Counts plus `queuePending` and `estimatedDailyCapacity` |

Dispatch and resend are allowed in `DRAFT` and `OPEN`, never in `CLOSED`.
Tokens are never returned or logged.

## Cloudinary

`POST /api/v1/host/stations/:stationId/uploads/sign`

- DRAFT and host-owned
- Request: `{ kind: "candidate_photo"|"host_branding", candidateUuid?, draftSessionId }`
- Response includes `cloudName`, `apiKey`, `timestamp`, `signature`, `publicId`, `assetFolder`, `uploadPreset`, and `maxBytes: 2097152`.

`PUT /api/v1/host/stations/:stationId/logo`

- DRAFT and host-owned
- Request: `{ stagingPublicId }`
- Response: `{ station }`

Candidate and logo promotion store public IDs only. The frontend constructs:

`https://res.cloudinary.com/<cloudName>/image/upload/<named-transformation>/<publicId>`

- `ballot_card_thumb`: `c_fill,g_face,w_320,h_320,f_auto,q_auto:eco`
- `ballot_card_placeholder`: `e_blur:1000,q_1,w_40`

## Public station and voting

| Method | Path | Auth | Request |
| --- | --- | --- | --- |
| `GET` | `/api/v1/public/stations/:publicId` | None | Public station detail |
| `POST` | `/api/v1/public/stations/:publicId/vote/enter` | None | Restricted `{ email, token }` |
| `POST` | `/api/v1/public/stations/:publicId/vote/submit` | Restricted bearer session or Open none | `{ selections, deviceUuid?, fingerprintHash? }` |
| `GET` | `/api/v1/public/stations/:publicId/results` | Results mode dependent | None |

Wrong Restricted email/token returns `401 errors.vote.invalidCredentials`. Five failures lock for 15 minutes; ten flag the member.
Cast-vote rows contain no voter/device reference or timestamp.

## Analytics

| Method | Path | Auth |
| --- | --- | --- |
| `GET` | `/api/v1/host/stations/:stationId/analytics/snapshot` | Host session |
| `GET` | `/api/v1/host/stations/:stationId/analytics/audit` | Host session |
| `GET` | `/api/v1/host/stations/:stationId/analytics/export.csv` | Host session |

Restricted turnout is ballots submitted divided by roster size. Restricted snapshots include `rosterSize`, `turnoutPercent`, and `invitationCounts: { sent, queued, failed, notSent }`.
Public Poll counters remain unchanged. Audit reads only `has_voted` and `voted_at`; it never joins cast votes.

## Removed endpoints

The following v3 endpoints are removed:

- `/api/v1/public/stations/:publicId/register`
- `/api/v1/public/stations/:publicId/status`
- `/api/v1/host/stations/:stationId/voters`
- All voter approval, rejection, bulk, revoke, reissue, block-number and voter integrity routes
- `/registration-config`
- `/extend-registration`
- `/voter-cap`

Removed fields include phone number, mobile-only, estimated voter count, registration window, approval status, voter cap and approval/rejection DTO fields.
