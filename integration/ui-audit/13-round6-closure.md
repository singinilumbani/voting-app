# Round 6 Closure

## Result summary

| Part | Result | Evidence |
|---|---|---|
| A - Back to Sign In | PASS | Both `/verify-email-verified` and `/reset-success` opened the Sign In dialog on Desktop and Mobile. |
| B - Cloudinary upload and ballot photo | BLOCKED | Both signed uploads and Cloudinary upload requests returned HTTP 200, but image delivery was rejected with HTTP 401 and the ballot image did not render. |

The existing verified Round 5 host was reused. No signup or email verification was triggered.

## Environment and cleanup

| Check | Result |
|---|---|
| Browser | Visible Chromium (`headless: false`) |
| Viewports | Desktop `1280x800`; Mobile `390x844` |
| Backend health | HTTP 200 |
| Frontend proxy health | HTTP 200 |
| `429` responses | 0 |
| `.env.local` initial multiplier | Absent |
| Rate-limit restoration | `RATE_LIMIT_RESTORED: YES` (original file bytes restored and verified) |
| Development server ports 8787/3000 | Stopped and confirmed not listening |

## Part A - Back to Sign In

| Source route | Viewport | Destination and form assertions | Result |
|---|---|---|---|
| `/verify-email-verified` | Desktop | `/?auth=signin`; Sign In dialog, username, password, and Sign In action visible | PASS |
| `/reset-success` | Desktop | `/?auth=signin`; Sign In dialog, username, password, and Sign In action visible | PASS |
| `/verify-email-verified` | Mobile | `/?auth=signin`; Sign In dialog, username, password, and Sign In action visible | PASS |
| `/reset-success` | Mobile | `/?auth=signin`; Sign In dialog, username, password, and Sign In action visible | PASS |

Next.js `params`/`searchParams` outside-Suspense warnings: `0`.

Screenshots:

- [Desktop](./screenshots/13-back-to-signin-desktop.png)
- [Mobile](./screenshots/13-back-to-signin-mobile.png)

## Part B - Cloudinary and ballot

The Open station was created with HTTP 201 and launched with HTTP 200. The 400x400 PNG fixture is [round6-test.png](./fixtures/round6-test.png).

| Stage | `/uploads/sign` | `typeof body.overwrite` | Sign response top-level keys | `api.cloudinary.com` |
|---|---:|---|---|---|
| Group logo (`host_branding_signed`) | 200 | `boolean` | `allowedFormats`, `apiKey`, `assetFolder`, `cloudName`, `constraints`, `kind`, `maxBytes`, `overwrite`, `publicId`, `signature`, `tags`, `timestamp`, `uploadPreset` | HTTP 200; `error.message`: none |
| Candidate A photo (`candidate_photo_signed`) | 200 | `boolean` | `allowedFormats`, `apiKey`, `assetFolder`, `cloudName`, `constraints`, `kind`, `maxBytes`, `overwrite`, `publicId`, `signature`, `tags`, `timestamp`, `uploadPreset` | HTTP 200; `error.message`: none |

Only the key names and the type of `overwrite` were recorded; no signed values were captured.

Although both uploads succeeded, Cloudinary delivery did not:

| Delivery request | HTTP | Sanitized `x-cld-error` |
|---|---:|---|
| Original image and current bare transform URLs | 401 | `Transformation / is not allowed` |
| `t_ballot_card_thumb` URL variant | 401 | `Transformation t_ballot_card_thumb/ is not allowed` |
| `t_ballot_card_placeholder` URL variant | 401 | `Transformation t_ballot_card_placeholder/ is not allowed` |

Ballot checks:

| Viewport | Candidate A image | Broken images | Selection/checkmark | Computed CSS at capture | Candidate B deselection |
|---|---|---:|---|---|---|
| Desktop | `complete=true`, `naturalWidth=0` | 1 | PASS | `filter: blur(0px)`; `backdrop-filter: none` | PASS |
| Mobile | `complete=true`, `naturalWidth=0` | 1 | PASS | `filter: blur(0px)`; `backdrop-filter: none` | PASS |

The image is broken, so visible photo rendering and an effective blur are **not verified**. The CSS value captured was zero-radius blur, not a visible blur effect.

Screenshots:

- [Uploads successful, desktop wizard](./screenshots/13-cloudinary-upload-success-desktop.png)
- [Ballot selection, Desktop](./screenshots/13-ballot-photo-blur-desktop.png)
- [Ballot selection, Mobile](./screenshots/13-ballot-photo-blur-mobile.png)

## Regression checks

| Check | Result |
|---|---|
| `/s/does-not-exist-123` | HTTP 404 |
| Browser-observed favicon 404s during visited pages | 0 |
| Direct GET `/favicon.ico` | HTTP 404 |
| Duplicate MSW initialization warnings | 0 |
| Raw i18n keys in inspected pages | 0 |
| Next.js params/searchParams outside-Suspense warnings | 0 |

## Follow-up

- The live upload response now satisfies the frontend contract (`overwrite` is boolean), and both Cloudinary upload requests return HTTP 200.
- Image delivery remains blocked by Cloudinary's transformation policy. The generated delivery URL format also needs a code review: Cloudinary's [named transformation documentation](https://cloudinary.com/documentation/named_transformations) uses the `t_<name>` URL form. The current delivery helper emits bare names; test/allow the intended names after correcting that format.
- Direct `/favicon.ico` returned HTTP 404 even though the pages did not generate automatic favicon 404 requests.
- No application source files were changed by this audit.
