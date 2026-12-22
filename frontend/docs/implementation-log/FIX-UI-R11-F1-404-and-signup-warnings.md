# FIX-UI-R11-F1 — Public 404, Date.now prerender error, and Sign-Up-only warnings

- **Date:** 2026-12-21
- **Scope:** `frontend/` only
- **Status:** Complete; all checks pass.

## R10-OBS-1 root cause and fix

### HTTP 200 instead of 404

`FIX-R10-F1` removed `export const instant = false` from
`src/app/s/[publicId]/layout.tsx` and wrapped the station existence check in
`<Suspense>`. Rendering the Suspense fallback commits the HTTP response headers
with `200 OK`; when `notFound()` later throws, Next.js 16 cannot change the
already-sent status (see the streaming HTTP contract). The not-found UI rendered
inside a 200 response.

Fix: the layout is blocking again (no Suspense around the lookup) and exports
`instant = false`, which opts the segment out of instant-navigation validation.
`notFound()` therefore runs before any streaming shell is committed.

Verified in the dev server against a local API stub returning 404:

- `GET /s/does-not-exist-123` → **HTTP 404**
- Body contains `Page not found` and
  `The page you requested could not be found.`

`/host/**` was not touched and keeps its Suspense boundaries.

### `Date.now()` prerender error

The only render-time `Date.now()` in the public station tree was in
`BallotExperience`:

```ts
const [sessionExpired, setSessionExpired] = useState(
  () => hasExpiredSession(expiresAt),
);
```

The lazy `useState` initializer runs while Next prerenders the client component
on the server. Fix:

- Initial state is now `false`; expiry is evaluated in a deferred effect
  callback (`setTimeout(0)`) so it only runs on the client.
- The blocking layout calls `await connection()` before reading `params`, so
  Next renders this segment dynamically at request time and never evaluates
  unstable time values during prerender.

Result: the `Next.js encountered the unstable value Date.now() while
prerendering` console error is gone. A dev-only instant-validation diagnostic
can still be emitted when an opted-out route intentionally throws `notFound()`
during validation; it does not affect the HTTP 404 response and is not a
`Date.now`, URL-data, or Suspense error.

## Auth warning changes

### Sign In

Removed entirely from `Sign In`:

- `signInUsernameHint` and `signInPasswordHint`
- `helperTone="warning"` and the amber helper text on both credential fields

Opening Sign In now shows neutral inputs with no warning or error styling.
Red errors still appear only after an invalid submit (`role="alert"`, error
icon, red border) or a backend `401` invalid-credentials response. The 401
alert remains red inside Sign In and clears on mode change (AUTH-UX-1).
AUTH-UX-2 focus isolation and AUTH-UX-3 single step indicator are unchanged.

### Forgot Password / Reset Password

- Forgot Password: removed the pre-input amber email hint.
- Reset Password: removed the amber tones; the password length text is a
  neutral helper again, and the confirm-password mismatch hint is gone. Red
  errors still appear on invalid submit.

### Sign Up (kept, both LONG_TERM and TEMPORARY)

Step 2 still shows pre-input guidance for username, email, password length,
and non-empty confirm mismatch. Submitting invalid values switches the failing
fields to red errors. OBS-8-1 remains fixed: arriving from the tier notice
shows zero red errors.

## Warning token and contrast

Token in `src/styles/globals.css`:

```css
--color-warning: #ba5c2d;
--color-on-warning: #ffffff;
```

Chosen pairing for `.ui-field__helper--warning`:

- Background: `var(--color-warning)` (`#BA5C2D`)
- Text and icon: `var(--color-on-warning)` (`#FFFFFF`)
- Left accent border: `var(--color-carbon)`

Contrast:

| Pair | Ratio | Result |
| --- | --- | --- |
| White `#FFFFFF` on warning `#BA5C2D` | **4.51:1** | WCAG AA normal text |
| Carbon `#1D2124` on warning `#BA5C2D` | 3.60:1 | Rejected for text; not used |

The warning colour is the dominant surface, with white text for AA
readability.

## Files changed

- `src/app/s/[publicId]/layout.tsx`
- `src/app/s/[publicId]/layout.test.tsx`
- `src/app/route-suspense.test.tsx`
- `src/components/voter/BallotExperience.tsx`
- `src/components/auth/AuthDialog.tsx`
- `src/components/auth/AuthPages.tsx`
- `src/components/auth/auth-validation-hints.test.tsx`
- `src/styles/globals.css`

## Commands run

pnpm was not on `PATH`; the project-pinned pnpm 12.4.1 was run from
`/tmp/opencode` with Node 26.8.2
(`node /tmp/opencode/pnpm-install/package/bin/pnpm.mjs <script>`).

| Command | Result |
| --- | --- |
| `pnpm typecheck` | Pass |
| `pnpm lint` | Pass |
| `pnpm test` | Pass — 59 files, 311 tests |
| `pnpm check:tokens` | Pass |
| `pnpm check:i18n` | Pass — 626 keys checked |
| `pnpm check:api-keys` | Pass — 99 catalog keys |
| `pnpm build` | Pass |

`git status --short -- .` from `frontend/` shows only frontend paths; no path
starts with `../`.
