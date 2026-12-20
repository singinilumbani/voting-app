# FIX-UI-R7-F1: Cloudinary `t_` URLs, Ballot Selection Blur, and `favicon.ico`

Date: 2026-12-20
Scope: `frontend/` only (no `../backend` or repo-root files edited)

## 1. Cloudinary delivery URLs

### Root cause

`cloudinaryImageUrl()` emitted bare named-transformation labels:

- Before: `https://res.cloudinary.com/demo/image/upload/ballot_card_thumb/dev/staging/host-1/draft-1/candidate-1`
- Before: `https://res.cloudinary.com/demo/image/upload/ballot_card_placeholder/dev/elections/host-1/station-1/candidates/candidate-1`
- Before (group logo): `https://res.cloudinary.com/demo/image/upload/ballot_card_thumb/dev/elections/host-1/station-1/branding/logo`

Under Cloudinary Strict Transformations, delivery requires the named
transformation segment to carry the `t_` prefix. A bare label, an empty
transformation segment, or an untransformed original returns HTTP `401`
(`x-cld-error: Transformation ... is not allowed`).

### Fix

`src/lib/cloudinary-image.ts` now builds:

`https://res.cloudinary.com/<cloudName>/image/upload/t_<name>[/v<version>]/<encodedPublicId>`

- After: `https://res.cloudinary.com/demo/image/upload/t_ballot_card_thumb/dev/staging/host-1/draft-1/candidate-1`
- After: `https://res.cloudinary.com/demo/image/upload/t_ballot_card_placeholder/dev/elections/host-1/station-1/candidates/candidate-1`
- After (group logo): `https://res.cloudinary.com/demo/image/upload/t_ballot_card_thumb/dev/elections/host-1/station-1/branding/logo`
- Optional version: `https://res.cloudinary.com/demo/image/upload/t_ballot_card_thumb/v1767225600/dev/elections/host-1/station-1/candidates/candidate-1`

Behavior details:

- Transformation segment is always `t_${transform}` (`t_ballot_card_thumb`,
  `t_ballot_card_placeholder`).
- Public ID folder slashes are preserved (`dev/staging/...` stays slash-separated,
  never `%2F`); each segment is individually `encodeURIComponent`-encoded
  (spaces, `#`, etc.).
- Leading/trailing slashes and repeated slashes in the public ID are normalized
  away, so output has no `/upload//`, no trailing slash, and no empty path.
- Optional `version` accepts `123`, `"123"`, or `"v123"` and emits `v123`;
  invalid versions are ignored rather than emitting an empty segment.
- Empty, whitespace, `null`, or `undefined` public IDs return `""`; missing
  `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` also returns `""`.
- A full `https://res.cloudinary.com/.../image/upload/...` URL is accepted,
  its existing transformation/version segments are stripped, and it is rebuilt
  with the requested `t_<name>` transformation (so no raw/double transform is
  emitted). Non-Cloudinary absolute URLs return `""`.

### Caller audit

| Caller | Usage | Result |
| --- | --- | --- |
| `src/components/voter/BallotExperience.tsx` | Candidate card thumbnail + placeholder background | Both now use `t_ballot_card_thumb` / `t_ballot_card_placeholder` through the helper |
| `src/components/host/StationWizard.tsx` | Candidate preview placeholder background + thumbnail | Through the helper; now prefixed |
| `src/components/host/StationDetail.tsx` | Candidate thumbnail | Through the helper; now prefixed |
| `src/components/host/ImageUploader.tsx` | Upload preview for both `candidate_photo` and `host_branding` | Through the helper with `ballot_card_thumb`; now prefixed |
| `src/lib/voter/candidate-image.ts` | Public ID extraction | Ignores legacy URL fields; no delimiter changes needed |

No other code constructs `res.cloudinary.com` delivery URLs.

### Group logo transformation

Group logo rendering (host branding upload preview) uses
`t_ballot_card_thumb`. It is NOT an untransformed original URL.

**Owner action needed:** no third transformation is required for the group
logo. Only `ballot_card_thumb` and `ballot_card_placeholder` need to be
allowlisted in the Cloudinary Console with Strict Transformations enabled.
(`host_logo_thumb` is not used.)

## 2. Ballot candidate selection blur

### Audit

The selection blur is a plain CSS rule in `src/styles/globals.css` (not a
dynamic Tailwind utility), so it is always bundled. Before this fix the rule
targeted only the descendant `<img>`:

```css
.voter-candidate__image img {
  transition: filter var(--transition-duration-short) var(--ease-standard);
}
.voter-candidate--selected .voter-candidate__image img {
  filter: blur(2px);
}
```

The Round 6 audit sampled `filter: blur(0px); backdrop-filter: none`, which is
consistent with sampling the wrong element (the card/overlay, which has no
blur) or sampling the `<img>` while the filter transition had not settled. In
addition, a broken/unloaded `<img>` left the placeholder background layer
unblurred.

### Fix

The blur is now applied to the whole photo layer (the container that holds the
placeholder background and the `<img>`):

```css
.voter-candidate__image {
  /* ... */
  transition: filter var(--transition-duration-short) var(--ease-standard);
}

.voter-candidate--selected .voter-candidate__image {
  filter: blur(2px);
}
```

- **Exact blur element selector:** `button.voter-candidate--selected .voter-candidate__image`
  (the layer also carries `data-testid="candidate-image-layer"`).
- **CSS property:** `filter: blur(2px)` (NOT `backdrop-filter`).
- **Expected computed style on the sampled layer:** `blur(2px)` once selected
  and the 150ms transition settles; `none` when unselected.
- The descendant `<img>` is blurred by the parent layer's filter; its own
  computed `filter` is `none` by design. Sample the layer, not the `<img>`.
- The checkmark overlay `.voter-candidate__check` is a sibling of the image
  layer and remains unblurred.
- `prefers-reduced-motion: reduce` only disables the transition
  (`transition: none`); the static selected blur remains active.
- Build output confirms the rule is bundled by Tailwind v4:
  `.next/static/chunks/26ergczcygtl-.css` contains
  `.voter-candidate--selected .voter-candidate__image{filter:blur(2px)}`.

### Tests

- `src/components/voter/BallotExperience.test.tsx` now verifies the selected
  class moves between Candidate A and Candidate B, the image layer is present,
  the checkmark overlay appears only on the selected card, the existing URL
  expectations require `t_ballot_card_thumb` / `t_ballot_card_placeholder`, and
  the stylesheet contains `filter: blur(2px)` plus the reduced-motion override.

## 3. `src/app/favicon.ico`

Generated a valid binary ICO containing two PNG-in-ICO frames rasterized from
the brand mark in `src/app/icon.svg` (Pacific Cyan `#2DAEEB`, Carbon Black
`#1D2124`, rounded square + dark blocks + cyan checkmark):

- ICO header magic: `00 00 01 00` (reserved 0, type 1, image count 2)
- Frame 1: 16x16, 32-bit RGBA PNG, 202 bytes, offset 38
- Frame 2: 32x32, 32-bit RGBA PNG, 269 bytes, offset 240
- Total file size: 509 bytes
- `src/app/icon.svg` retained alongside it.

Verification after `pnpm build` (`next start` on port 3000):

- `GET /favicon.ico` -> HTTP `200`, `content-type: image/x-icon`
- Response body: 509 bytes, starts with `00 00 01 00`
- `.next/server/app/favicon.ico` emitted by the build.

## Files changed

- `src/lib/cloudinary-image.ts`
- `src/lib/cloudinary-image.test.ts`
- `src/components/voter/BallotExperience.tsx`
- `src/components/voter/BallotExperience.test.tsx`
- `src/styles/globals.css`
- `src/app/favicon.ico` (new)
- `docs/implementation-log/FIX-UI-R7-F1-cloudinary-urls-blur-and-favicon.md` (new)

## Commands run and results

Commands were run with Node `v26.8.2` (`$HOME/.nvm/versions/node/v26.8.2/bin`)
on `PATH` so `pnpm 12.4.1` met the project's `node >=22` engine.

- Stale `.next/` (from an older route tree referencing a removed `/register`
  route) was removed before typechecking.
- `pnpm exec vitest run src/lib/cloudinary-image.test.ts src/components/voter/BallotExperience.test.tsx`
  — passed, 2 files / 23 tests.
- `pnpm typecheck` — passed.
- `pnpm lint` — passed.
- `pnpm test` — passed, 54 files / 263 tests.
- `pnpm check:tokens` — passed.
- `pnpm check:i18n` — passed (608 keys checked).
- `pnpm check:api-keys` — passed (99 catalog keys).
- `pnpm build` — passed on Next.js 16.4.5.
- `pnpm typecheck` (after build) — passed.
- `GET http://localhost:3000/favicon.ico` — HTTP 200, `image/x-icon`,
  509 bytes, ICO magic `00 00 01 00`.
- `git diff --check -- .` — clean.
- Compiled CSS chunk check — `.voter-candidate--selected .voter-candidate__image{filter:blur(2px)}`
  present in `.next/static/chunks/26ergczcygtl-.css`.

## Scope note

The repository root also contained pre-existing modifications under
`../backend/` and the user's uncommitted `docs/api-reference.md` change. These
were not edited by this work; `git status --short` run from `frontend/` shows
the pre-existing `../backend/...` entries alongside the frontend changes above.

The live browser closure audit (Step 3) and its writes under
`integration/ui-audit/` / temporary `backend/.env.local` change are outside this
session's `frontend/`-only scope and were not performed here.
