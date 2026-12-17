# Round 2 Diagnosis

## Live Analytics verdict: CROSS-LAYER CONTRACT MISMATCH

The Live Analytics page is not failing because of an HTTP/network outage. The snapshot request returns HTTP 200, but the response for the Open/Public Poll station does not match the frontend Zod contract.

The frontend snapshot schema in `frontend/src/lib/api/schemas.ts` rejects the nullable Open-station fields:

- `issue.path`: `["rosterSize"]`
- `issue.code`: `"invalid_type"`
- `issue.expected`: `"number"`
- `issue.received`: `"null"`
- `issue.path`: `["invitationCounts"]`
- `issue.code`: `"invalid_type"`
- `issue.expected`: `"object"`
- `issue.received`: `"null"`

The live backend response also contains `turnoutPercent: null`. That field is not declared in the frontend snapshot schema, but `.passthrough()` allows it. The two definite schema failures are `rosterSize` and `invitationCounts`.

Copy-paste summary for fix prompts:

```text
Verdict: CROSS-LAYER CONTRACT MISMATCH
Live GET /api/v1/host/stations/:stationId/analytics/snapshot returns 200.
For an Open/Public Poll station it sends rosterSize: null and invitationCounts: null.
The frontend analyticsSnapshotSchema rejects null with issue.path ["rosterSize"] / ["invitationCounts"],
issue.code "invalid_type", received "null", causing React Query to enter isError and the UI to render
"An unexpected error occurred" / "Analytics are not available right now".
The backend audit and CSV endpoints return 200; reconcile and document nullable Public Poll fields.
```

## Live API evidence

Visible browser viewport: `1280x800`.

| Endpoint | HTTP | Sanitized response shape |
|---|---:|---|
| `GET /api/v1/host/stations/:stationId/analytics/snapshot` | 200 | `{ stationId: string, stationName: string, stationMode: string, status: string, state: string, ballotsCast: number, rosterSize: null, invitationCounts: null, turnoutPercent: null, possibleDuplicates: number, timeRemainingSeconds: number, categories: array, abstentions: number, lastUpdated: string }` |
| `GET /api/v1/host/stations/:stationId/analytics/audit` | 200 | `{ events: array, limit: number, nextBefore: null }` |
| `GET /api/v1/host/stations/:stationId/analytics/export.csv` | 200 | `text/csv`, 4 lines including the CSV header |

- No analytics request failed.
- No failed network request belonged to analytics.
- No frontend Zod issue was logged to the console; the React Query error boundary/UI handled the Zod-safe parsing failure and rendered the error banners.
- No backend analytics error or stack trace appeared in the backend dev log.
- The audit drawer returned 0 check-ins and the expected no-check-ins UI.
- The CSV export request returned 200.

The live Open snapshot shape is in [08-round2-diagnosis.json](./.tmp/08-round2-diagnosis.json). Screenshot: [08-live-analytics-desktop.png](./screenshots/08-live-analytics-desktop.png).

## API documentation match

`frontend/docs/api-reference.md` documents the analytics endpoints but only states that Restricted snapshots include `rosterSize`, `turnoutPercent`, and `invitationCounts`. It does **not** document the live Open/Public Poll representation of those fields as `null`.

Verdict: the API reference is incomplete relative to the live backend response shape. It does not match the full live contract for Public Poll/Open snapshots.

## P1-4 diagnosis

Verdict: the fresh-host signup did not reach `/host` because email verification is enabled, not because the `/host` route or session guard was clearly broken.

Evidence:

- `ENABLE_EMAIL_VERIFICATION=true` is configured in the backend local environment.
- `AuthDialog` calls `onVerificationRequired(email)` when signup returns `verificationRequired: true`.
- `LandingPage` stores the pending verification email and redirects to `/verify-email-pending`.
- The Round 1 `07` script's fresh signup therefore stopped at the verification-pending flow and was never a valid `/host` empty-state check.

Copy-paste summary:

```text
P1-4 verdict: NOT a signup/auth guard bug demonstrated in this run.
With ENABLE_EMAIL_VERIFICATION=true, a fresh signup correctly receives verificationRequired=true
and redirects to /verify-email-pending instead of /host. A verified/long-term or test host session
is required to inspect the /host empty state.
```

## P1-4 styling inspection

The empty-state implementation currently needs no code change for the originally reported styling:

- Component: `frontend/src/components/host/StationDashboard.tsx`
- Icon source: `frontend/src/components/ui/Icon.tsx`
- Icon name: `how_to_vote`
- Icon class: `material-symbols-outlined`
- Not the rounded icon class
- Size: `4.5rem`
- Color: `var(--color-alabaster)`, whose value is `#DADFE1`
- Opacity: `0.6`
- Empty-state class: `host-empty-state`
- CSS: `frontend/src/styles/globals.css`

The existing `StationDashboard.test.tsx` also asserts the outlined class, Alabaster color, `4.5rem` size, and `0.6` opacity.

## Cloudinary readiness

Presence-only check:

- `CLOUDINARY_CLOUD_NAME`: present and non-empty
- `CLOUDINARY_API_KEY`: present and non-empty
- `CLOUDINARY_API_SECRET`: present and non-empty
- `CLOUDINARY_UPLOAD_PRESET`: absent
- `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`: present and non-empty

No credential values are included in this report.
