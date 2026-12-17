# Round 5 Closure Verification

## P1-4 real verification

User observation recorded verbatim:

> "the verification worked(seemingly), when I clikced the verification link it redirected me to a page with a modal that said my verification was successful, however when I clikced on the back to signin button i was redirecteed to the landing page not the signup page which is a problem lowkey but for now, as long as you can verify in the backend that the account is indeed verified then it is ok"

Backend verification confirmed:

- Username found: yes
- `email_verified_at` present: yes
- Station count: `0`

P1-4 is **PASS**.

Desktop and Mobile empty-state metrics:

| Viewport | Icon class | Font size | Color | Opacity | Station cards | FAB |
|---|---|---|---|---:|---:|---|
| 1280x800 | `material-symbols-outlined` | `72px` | `rgb(218, 223, 225)` | `0.6` | `0` | hidden |
| 390x844 | `material-symbols-outlined` | `72px` | `rgb(218, 223, 225)` | `0.6` | `0` | hidden |

Screenshots:

- [Desktop](./screenshots/12-host-empty-desktop.png)
- [Mobile](./screenshots/12-host-empty-mobile.png)

## Roster pagination contract

The live `GET /api/v1/host/stations/:id/roster` endpoint returned HTTP `200` on Desktop and Mobile.

Top-level keys:

- `members`
- `counts`
- `total`
- `page`
- `pageSize`

Types: `members` object, `counts` object, `total` number, `page` number, `pageSize` number.

Zero Zod `invalid_type` issues were observed for `total`, `page`, or `pageSize`. The roster table rendered without horizontal overflow.

Result: **PASS**

- [Desktop screenshot](./screenshots/12-roster-pagination-desktop.png)
- [Mobile screenshot](./screenshots/12-roster-pagination-mobile.png)
- [Machine evidence](./.tmp/12-roster-pagination.json)

## Cloudinary logo and candidate

Both uploads were attempted with the accessible labels.

| Stage | Sign HTTP | Sign response | Cloudinary HTTP | Browser/console |
|---|---:|---|---:|---|
| Group logo | `200` | Signed response keys present | No Cloudinary request observed | `[cloudinary-upload-failed] stage=sign message=sign_failed` |
| Candidate photo | `200` | Signed response keys present | No Cloudinary request observed | `[cloudinary-upload-failed] stage=sign message=sign_failed` |

For both sign responses:

- `overwrite` was a number (`number`)
- frontend `uploadSignatureSchema` requires `overwrite: z.boolean()`
- the live response therefore fails Zod validation before the Cloudinary `XMLHttpRequest` is sent

Result: **CODE BUG / OPEN**

No Cloudinary `error.message` or `requestfailed.errorText` was observed because no Cloudinary request left the browser. Screenshot: [12-cloudinary-error-desktop.png](./screenshots/12-cloudinary-error-desktop.png)

## Health and cleanup

- Direct health: HTTP `200`
- Proxy health: HTTP `200`
- `429` occurrences: `0`
- `RATE_LIMIT_RESTORED: YES`
- Ports `8787` and `3000`: stopped
