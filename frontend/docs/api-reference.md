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
| `DELETE` | `/api/v1/host/auth/account` | Host session | Body `{ "confirm": "DELETE" }`; permanent account deletion |

For compatibility with the frontend API proxy, the same host-auth routes are also mounted under `/api/v1/auth`. The canonical backend path remains `/api/v1/host/auth`.

## Host stations

All station endpoints require `host_session` and ownership.

Statuses: `DRAFT`, `OPEN`, `CLOSED`, `ARCHIVED`, `CANCELLED`.

The public share-link path is `/s/:publicId` relative to `APP_BASE_URL`.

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
| `POST` | `/api/v1/host/stations/:stationId/start-voting` | No body/`{}` returns warning; `{ "confirm": true }` opens | Warning includes unsent invitation count |
| `DELETE` | `/api/v1/host/stations/:stationId` | None | DRAFT only; transactionally deletes station-owned records and attempts Cloudinary prefix purge |
| `POST` | `/api/v1/host/stations/:stationId/cancel` | `{ confirm?: "CANCEL" }` | OPEN cancellation requires confirmation |
| `GET` | `/api/v1/host/stations/:stationId/activity-log` | None | Station activity list |

Opening Restricted stations requires a title, at least one category with two candidates, and at least one roster member.

`DELETE /api/v1/host/stations/:stationId`

- Auth: host session and station ownership
- Allowed only when `status === DRAFT`
- Success: `204`
- Non-DRAFT: `409 errors.station.delete_only_draft`
- Transaction deletes station-owned candidates, categories, roster members, votes, device records, activity, email jobs and the station
- Cloudinary prefix purge is attempted first and failures do not block database deletion

Before confirmation, `POST /api/v1/host/stations/:stationId/start-voting` with `{}` returns:

```json
{
  "requiresConfirmation": true,
  "warningKey": "warnings.station.pending_invitations",
  "pendingCount": 250,
  "unsentCount": 250
}
```

Confirm with exactly `{ "confirm": true }`. Confirmation opens or schedules the station and returns:

```json
{ "requiresConfirmation": false, "station": "StationDto" }
```

Opening rejects an empty Restricted roster with `400 errors.station.roster_required` and incomplete categories/candidates with `400 errors.station.ballot_incomplete`.

## Activity log

The activity-log `eventType` enum contains only the event types the backend writes:

- `CANDIDATE_ADDED`
- `CANDIDATE_EDITED`

`GET /api/v1/host/stations/:stationId/activity-log` returns:

```json
{
  "activity": [
    {
      "id": "UUID",
      "pollingStationId": "UUID",
      "actorUserId": "UUID | null",
      "eventType": "CANDIDATE_ADDED | CANDIDATE_EDITED",
      "createdAt": "UTC timestamp"
    }
  ]
}
```

Station deletion and draft/category/candidate lifecycle do not create approval or registration events.

## Restricted roster

| Method | Path | Request | Response |
| --- | --- | --- | --- |
| `GET` | `/api/v1/host/stations/:stationId/roster` | Query `search`, `dispatchStatus`, `hasVoted`, `page` (default `1`), `pageSize` (default `50`, maximum `200`) | Paginated members and counts |
| `POST` | `/api/v1/host/stations/:stationId/roster/import` | `{ rows: RosterRow[] }`, maximum 500 | `{ stored, invalid: [{ index, errors }] }` |
| `POST` | `/api/v1/host/stations/:stationId/roster/members` | `{ firstName, lastName, email }` | `{ member }` |
| `PATCH` | `/api/v1/host/stations/:stationId/roster/members/:memberId` | `{ firstName, lastName, email }` | `{ member }` |
| `DELETE` | `/api/v1/host/stations/:stationId/roster/members/:memberId` | None | `204` |
| `GET` | `/api/v1/host/stations/:stationId/roster/export.csv` | None | Safe CSV with names, email, dispatch status and has_voted |

Roster writes return `403 errors.roster.locked` outside `DRAFT`. Public Poll stations return `409 errors.roster.notRestricted`.

`GET /api/v1/host/stations/:stationId/roster` returns:

```json
{
  "members": [],
  "counts": {
    "total": 0,
    "notSent": 0,
    "queued": 0,
    "sent": 0,
    "failed": 0,
    "voted": 0
  },
  "total": 0,
  "page": 1,
  "pageSize": 50
}
```

`members` contains only the current 1-based page; they never include voter tokens.
`counts.total` and `total` count rows matching the current `search`,
`dispatchStatus`, and `hasVoted` filters. The remaining `counts` values are
the existing station-wide dispatch/voted totals.

## Invitations

| Method | Path | Request | Response |
| --- | --- | --- | --- |
| `POST` | `/api/v1/host/stations/:stationId/invitations/dispatch` | None | `{ notSent, queued, sent, failed, queued }` |
| `POST` | `/api/v1/host/stations/:stationId/roster/members/:memberId/resend` | None | `{ memberId, status: "QUEUED" }` |
| `GET` | `/api/v1/host/stations/:stationId/invitations/status` | None | `{ counts: { total, notSent, queued, sent, failed }, queuePending, estimatedDailyCapacity }` |

The invitation status response uses numeric counts and a boolean queue indicator:

```json
{
  "counts": {
    "total": 11,
    "notSent": 2,
    "queued": 3,
    "sent": 5,
    "failed": 1
  },
  "queuePending": true,
  "estimatedDailyCapacity": 300
}
```

`counts.total` is the sum of the four dispatch statuses. `queuePending` is `true`
only when `counts.queued` is greater than zero. `estimatedDailyCapacity` is the
sum of the remaining daily limits across enabled email provider keys.

Dispatch and resend are allowed in `DRAFT` and `OPEN`, never in `CLOSED`.
Tokens are never returned or logged.
When a station or member limit is reached, these endpoints return HTTP 429 with
`errors.dispatch.rate_limited` and no params.

## Cloudinary

`POST /api/v1/host/stations/:stationId/uploads/sign`

- DRAFT and host-owned
- Request: `{ kind: "candidate_photo"|"host_branding", candidateUuid?, draftSessionId }`
- Response JSON:

```json
{
  "kind": "candidate_photo",
  "cloudName": "string",
  "apiKey": "string",
  "timestamp": 1767225600,
  "signature": "hex SHA-1 string",
  "publicId": "dev/staging/{host_id}/{draft_session_id}/{candidate_uuid_or_logo}",
  "assetFolder": "voting-app/dev/staging/{host_id}/{draft_session_id}/",
  "uploadPreset": "candidate_photo_signed",
  "overwrite": true,
  "tags": "account_type,station_id",
  "allowedFormats": "jpg,png,webp",
  "maxBytes": 2097152,
  "constraints": { "maxBytes": 2097152 }
}
```

For branding, `kind` is `host_branding` and `uploadPreset` is
`host_branding_signed`. `apiSecret` and `api_secret` are never returned.

The browser must append these exact `FormData` strings: `public_id` =
`publicId`, `asset_folder` = `assetFolder`, `upload_preset` = `uploadPreset`,
`overwrite` = `"true"` when the response boolean is `true` (or `"false"` for
false), `tags` = `tags` as one comma-delimited string, `allowed_formats` =
`allowedFormats` as one comma-delimited string, and `timestamp` =
`String(timestamp)`. Include `api_key`, `signature`, and `file` in the request.

The signature is SHA-1 over all signed key/value pairs sorted alphabetically by
key, rendered as `key=value` and joined with `&`, followed immediately by the
Cloudinary API secret. For the response above, the signed keys are
`allowed_formats`, `asset_folder`, `overwrite`, `public_id`, `tags`,
`timestamp`, and `upload_preset`; boolean `overwrite: true` serializes as
`overwrite=true`. `file`, `cloud_name`, `resource_type`, `api_key`, and
`signature` are excluded from the signature string.

`PUT /api/v1/host/stations/:stationId/logo`

- DRAFT and host-owned
- Request: `{ stagingPublicId }`
- Response: `{ station }`

Candidate and logo promotion store public IDs only (`cloudinaryPublicId` /
`logoPublicId`). The backend never returns a `res.cloudinary.com` delivery URL;
the frontend constructs delivery URLs from `cloudName`, the stored public ID,
and an allowlisted named transformation. Named transformations must use the
`t_` prefix:

`https://res.cloudinary.com/<cloudName>/image/upload/t_<named-transformation>/v<version>/<publicId>`

The `v<version>` segment is optional:

`https://res.cloudinary.com/<cloudName>/image/upload/t_<named-transformation>/<publicId>`

- `t_ballot_card_thumb`: `c_fill,g_face,w_320,h_320,f_auto,q_auto:eco`
- `t_ballot_card_placeholder`: `e_blur:1000,q_1,w_40`

Do not emit a bare transformation name
(`.../image/upload/ballot_card_thumb/...`), an empty transformation segment
(`.../image/upload//...`), or an untransformed original URL
(`.../image/upload/<publicId>`). With Strict Transformations enabled, only
allowlisted named transformations are delivered; other forms return HTTP 401.
The same rule applies to group logo public IDs.

Staging assets older than 48 hours are purged daily. Election prefix purge is attempted for retention, DRAFT station deletion and account deletion; failure does not block database deletion and retries on a later run.

## Public station and voting

| Method | Path | Auth | Request |
| --- | --- | --- | --- |
| `GET` | `/api/v1/public/stations/:publicId` | None | Public station detail |
| `POST` | `/api/v1/public/stations/:publicId/vote/enter` | None | Restricted `{ email, token }` |
| `POST` | `/api/v1/public/stations/:publicId/vote/submit` | Restricted bearer session or Open none | `{ selections, deviceUuid?, fingerprintHash? }` |
| `GET` | `/api/v1/public/stations/:publicId/results` | Results mode dependent | None |

Wrong Restricted email/token returns `401 errors.vote.invalidCredentials`. Five failures lock for 15 minutes; ten flag the member.
Cast-vote rows contain no voter/device reference or timestamp and no ballot-group ID. Abstentions are represented as null-candidate rows.

## Analytics

| Method | Path | Auth |
| --- | --- | --- |
| `GET` | `/api/v1/host/stations/:stationId/analytics/snapshot` | Host session |
| `GET` | `/api/v1/host/stations/:stationId/analytics/audit` | Host session; query `limit=500` max 500, `before=<ISO voted_at cursor>` | Station-wide check-in page |
| `GET` | `/api/v1/host/stations/:stationId/analytics/export.csv` | Host session |

### Analytics snapshot

`GET /api/v1/host/stations/:stationId/analytics/snapshot` returns the following JSON shape:

| Field | Restricted (`CLOSED_VOTE`) | Open (`PUBLIC_POLL`) |
| --- | --- | --- |
| `stationId` | `string` | `string` |
| `stationName` | `string` | `string` |
| `stationMode` | `"CLOSED_VOTE"` | `"PUBLIC_POLL"` |
| `status` | `"DRAFT" \| "OPEN" \| "CLOSED" \| "ARCHIVED" \| "CANCELLED"` | Same |
| `state` | `"WAITING" \| "LIVE" \| "FINAL"` | `"WAITING" \| "LIVE" \| "FINAL"` |
| `ballotsCast` | `number` | `number` |
| `rosterSize` | `number`, including `0` for an empty roster | `null` |
| `turnoutPercent` | `number`, including `0` when the roster or ballots cast is zero | `null` |
| `invitationCounts` | `{ sent: number, queued: number, failed: number, notSent: number }` | `null` |
| `possibleDuplicates` | `number`, currently `0` | `number` |
| `timeRemainingSeconds` | `number` or `null`; `0` or a positive number for an active station, `null` when no vote end is set | `number` or `null`; `0` or a positive number for an active station, `null` when no vote end is set |
| `categories` | `AnalyticsCategory[]` | `AnalyticsCategory[]` |
| `abstentions` | `number` | `number` |
| `lastUpdated` | ISO-8601 `string` | ISO-8601 `string` |

Each `AnalyticsCategory` contains:

```ts
{
  categoryId: string;
  title: string;
  abstainCount: number;
  abstainPercent: number;
  abstentions: number;
  candidates: Array<{
    candidateId: string;
    name: string;
    publicId: string | null;
    count: number;
    percentage: number;
    isLeader: boolean;
    isTie: boolean;
  }>;
}
```

Restricted turnout is ballots submitted divided by roster size. When the roster is empty, `turnoutPercent` is `0`; invitation counts are always numeric for the Restricted mode.

Open/Public Poll snapshots keep `rosterSize`, `turnoutPercent`, and `invitationCounts` as `null`; they report numeric `ballotsCast` and `possibleDuplicates`. The frontend must preserve these nullable fields in Restricted/Open response schemas.

### Analytics audit and export

The audit endpoint returns:

```json
{
  "events": [
    { "voterId": "string", "checkedInAt": "ISO-8601 string" }
  ],
  "limit": 500,
  "nextBefore": "ISO-8601 string or null"
}
```

`limit` defaults to `500` and is capped at `500`. `before` is an optional ISO-8601 cursor. The response is station-wide: Restricted check-ins use roster member rows, and Open stations do not expose category-grouped check-ins. The audit implementation reads only `registered_voters.has_voted` and `registered_voters.voted_at`; it never reads or joins `cast_votes`.

`export.csv` remains a CSV document containing category, candidate, vote count, percentage and leader/tie columns; abstain rows are included and do not expose voter choices or identity.

Host analytics and public results use the same leader/tie helper. A candidate is `isLeader` when its count is highest; `isTie` is true when two or more candidates share the highest count above zero.

Every category includes `abstainCount` and `abstainPercent`. Absent abstain selections contribute zero; when abstain is enabled, abstain counts are in the category denominator. Candidate percentages plus abstain percent sum to 100 unless no ballots exist, in which case percentages are 0.

The audit endpoint never reads `cast_votes`. Results access tokens remain valid until the station is archived or purged; they have no separate expiry.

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
