# Round 7 Closure

## Result summary

| Part | Result | Evidence |
|---|---|---|
| A — Direct favicon and regression checks | **PASS** | `GET /favicon.ico` returned HTTP `200`, `image/x-icon`, 509 bytes; `/s/does-not-exist-123` returned HTTP `404`; zero favicon 404s, duplicate MSW warnings, Suspense warnings, and raw i18n keys. |
| B — Live Cloudinary delivery, ballot photo rendering, and selection blur | **PASS** | Group logo, Candidate A thumbnail, and placeholder delivered with HTTP `200` and zero `x-cld-error` headers; Candidate A rendered with `naturalWidth > 0` on Desktop and Mobile; exact blur layer computed to `filter: blur(2px)` after selection and returned to `none` when Candidate B was selected. |

Both parts passed. No `res.cloudinary.com` request returned `401`/`404`, and no request failed.

## Environment and cleanup

| Check | Result |
|---|---|
| Browser | Visible Chromium (`headless: false`) via `/opt/google/chrome/chrome` |
| Viewports | Desktop `1280x800`; Mobile `390x844` |
| Backend health (direct) | HTTP `200` |
| Frontend proxy health | HTTP `200` |
| `429` responses | `0` |
| `APP_ENV` | `development` |
| Original `RATE_LIMIT_IP_MULTIPLIER` | Absent |
| Temporary `RATE_LIMIT_IP_MULTIPLIER` | `20` (during audit only) |
| Rate-limit restoration | `RATE_LIMIT_RESTORED: YES` (exact original bytes restored and byte-compared) |
| Development server ports `8787` / `3000` | Stopped and confirmed not listening |
| Fresh host/station | Fresh Open (`PUBLIC_POLL`) station created (`201`) and launched (`200`); no signup email triggered because `ENABLE_EMAIL_VERIFICATION=false` and signup returned `201` (not `202`). |

Local setup notes (no application source changes): the local development database snapshot was at migration 8, so the existing migration command was run to reach the current schema (15 recorded migrations). The local backend server process was started with process-level `PASSWORD_HASH_MAX_ITERATIONS=100000` to match the existing local `.env.local` password-hash iterations; no backend file other than the temporary `RATE_LIMIT_IP_MULTIPLIER` line was edited, and that line was restored inside `try ... finally`.

## Part A — Direct favicon and regression checks

| Check | Result |
|---|---|
| Direct `GET http://localhost:3000/favicon.ico` | HTTP `200` |
| Favicon `content-type` | `image/x-icon` (non-empty; accepted type) |
| Favicon bytes / magic | 509 bytes; `00 00 01 00` |
| `/s/does-not-exist-123` | HTTP `404` |
| Browser-observed automatic favicon `404` count | `0` |
| Duplicate MSW warning count | `0` |
| Next.js `params`/`searchParams` outside-Suspense warnings | `0` |
| Raw i18n keys in inspected pages | `0` |

## Part B — Live Cloudinary delivery, ballot rendering, and blur

### Signed uploads

| Stage | `/uploads/sign` HTTP | `typeof body.overwrite` | `api.cloudinary.com` HTTP | `error.message` |
|---|---:|---|---:|---|
| Group logo (`host_branding_signed`) | `200` | `boolean` | `200` | none |
| Candidate A photo (`candidate_photo_signed`) | `200` | `boolean` | `200` | none |

The 400x400 PNG fixture is [round6-test.png](./fixtures/round6-test.png). Candidate B was saved without a photo.

### Cloudinary image delivery (`res.cloudinary.com`)

Every observed `res.cloudinary.com` image response is listed below. Only the request kind, transformation segment, HTTP status, and `x-cld-error` header are recorded; no signed values, API keys, or signatures were captured.

| # | Request kind | Transformation segment | HTTP | `x-cld-error` |
|---:|---|---|---:|---|
| 1 | Candidate thumbnail | `t_ballot_card_thumb` | `200` | none |
| 2 | Candidate thumbnail | `t_ballot_card_thumb` | `200` | none |
| 3 | Placeholder | `t_ballot_card_placeholder` | `200` | none |
| 4 | Group logo | `t_ballot_card_thumb` | `200` | none |
| 5 | Candidate thumbnail | `t_ballot_card_thumb` | `200` | none |
| 6 | Placeholder | `t_ballot_card_placeholder` | `200` | none |
| 7 | Placeholder | `t_ballot_card_placeholder` | `200` | none |
| 8 | Placeholder | `t_ballot_card_placeholder` | `200` | none |

Delivery probes (live browser image loads):

| Asset | Transformation segment | Loaded | `naturalWidth` × `naturalHeight` | HTTP | `x-cld-error` |
|---|---|---|---:|---:|---|
| Group logo (`host_branding_signed`) | `t_ballot_card_thumb` | `true` | `320 × 320` | `200` | none |
| Candidate A thumbnail | `t_ballot_card_thumb` | `true` | `320 × 320` | `200` | none |
| Placeholder | `t_ballot_card_placeholder` | `true` | `400 × 400` | `200` | none |

`requestfailed` entries for `res.cloudinary.com`, `api.cloudinary.com`, and `/uploads/sign`: `0`.

### Ballot rendering and selection blur

The station does not render the group logo on the public ballot (`groupLogoImagesOnBallot = 0`), so group-logo delivery was verified through the probe above. Candidate A's `<img>` loads through the Next.js image optimizer; its raw `src` contains the URL-encoded transformation as `%2Ft_ballot_card_thumb%2F`, and the decoded Cloudinary URL contains `/t_ballot_card_thumb/` with no bare transform name and no double slash.

| Viewport | Candidate A `complete` | `naturalWidth` | Broken images | Decoded transform | Checkmark visible | Selection blur | Candidate B switch / A unselect |
|---|---|---:|---:|---|---|---|---|
| Desktop `1280x800` | `true` | `213` | `0` | `t_ballot_card_thumb` (no double slash, no bare name) | `true` | `blur(2px)` | PASS |
| Mobile `390x844` | `true` | `162` | `0` | `t_ballot_card_thumb` (no double slash, no bare name) | `true` | `blur(2px)` | PASS |

**Exact blur element selector:** `button.voter-candidate--selected .voter-candidate__image` (layer `data-testid="candidate-image-layer"`).  
**CSS property:** `filter` (`backdrop-filter` remains `none`).

| Selection state | Computed `filter` on exact layer | Computed `backdrop-filter` on exact layer | Computed `filter` on descendant `<img>` | Checkmark overlay |
|---|---|---|---|---|
| Before selection (Candidate A) | `none` | `none` | `none` | absent |
| Candidate A selected (after 400 ms transition settle) | `blur(2px)` | `none` | `none` | present, visible, `filter: none` |
| After selecting Candidate B (Candidate A) | `none` | `none` | `none` | absent |
| After selecting Candidate B (Candidate B) | `blur(2px)` | `none` | not applicable (no photo) | present, visible, `filter: none` |

Effective blur radius: `0px` before selection → `2px` with Candidate A selected → `0px` after selecting Candidate B. Candidate A aria-pressed switched `true` → `false`; Candidate B switched `false` → `true`.

Screenshots:

- [Ballot photo loaded, Desktop](./screenshots/14-ballot-photo-loaded-desktop.png)
- [Ballot photo blur, Desktop](./screenshots/14-ballot-photo-blur-desktop.png)
- [Ballot photo blur, Mobile](./screenshots/14-ballot-photo-blur-mobile.png)
- [Cloudinary uploads successful, Desktop](./screenshots/14-cloudinary-upload-success-desktop.png)

## Final environment lines

- `RATE_LIMIT_RESTORED: YES`
- `429` count: `0`
- Ports `8787` and `3000`: not listening after cleanup
