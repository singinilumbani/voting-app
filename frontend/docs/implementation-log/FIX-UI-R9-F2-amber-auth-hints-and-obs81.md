# FIX-UI-R9-F2 — Amber auth hints and OBS-8-1

- **Date:** 2026-12-21
- **Scope:** `frontend/` only
- **Status:** Complete; all checks pass.

## Warning/amber tokens and contrast

Added semantic tokens in `src/styles/globals.css`:

| Token | Value | Use |
| --- | --- | --- |
| `--color-warning-text` | `#8a4b00` | Hint text (deep amber) |
| `--color-warning-accent` | `#b45309` | Hint icon, left accent border |
| `--color-warning-container` | `#fef3c7` | Soft yellow-orange hint background |

Contrast (WCAG 2.x):

| Pair | Ratio | Result |
| --- | --- | --- |
| warning text on `--color-platinum` | **6.19:1** | Pass AA/AAA normal text |
| warning text on warning container | **6.11:1** | Pass AA/AAA normal text |
| warning accent on warning container | **4.51:1** | Pass AA text; passes 3:1 UI |
| error ochre `#d62600` on platinum | **4.62:1** | Pass AA normal text |

The hint is therefore readable amber, never red, until an actual error exists.
The red error state continues to use the existing `--color-ochre` /
`--color-ochre-container` tokens.

## Root cause of OBS-8-1

The dialog footer was built from one ternary. The "I understand, continue"
button (`tier-notice`, `type="button"`) and the "Create account" button
(`signup`, `type="submit" form="…-signup"`) occupied the same position in the
same fragment, so React reused the same DOM `<button>` and mutated its props
during the click. React flushes discrete click updates before the browser runs
the click's default action, so the browser saw a submit button tied to the newly
mounted signup form. `noValidate` let the submit through to `completeSignUp`,
which validated empty fields and immediately set the four red errors (username,
email, password, terms).

Fix in `AuthDialog.tsx`:

- Each footer action now has its own React `key` (`tier-notice-continue` vs
  `signup-submit`, plus keys on the other branches), forcing replacement rather
  than mutation of the DOM button.
- The tier-notice handler calls `event.preventDefault()` as defence in depth.
- `tier-notice` renders only `type="button"`; `signup` renders `type="submit"`
  with the form attribute.

## State transitions

The auth modal does not use `react-hook-form` or Zod validation modes; its
validation is manual in the submit handlers, so there was no `mode` /
`reValidateMode` setting to change. Hint tone is derived from the current value
and the error map, while red errors are only written on submit or server error.

### Sign In

| State | Username / password presentation |
| --- | --- |
| Initial (empty) | Amber hint with `info` icon and amber accent border; no `role="alert"`, no red border |
| Typing, still invalid | Hint stays amber; field error/server-invalid state cleared |
| Typing, valid | Hint disappears; nothing red |
| Invalid submit | Failing fields switch to red `ui-field__error` with `error` icon, red input border, `role="alert"` |
| Backend `401` | Red `.auth-error` alert with icon; both credential fields get `aria-invalid` + red border; amber hints suppressed |
| Mode change / close / reopen | `changeScreen` / `resetForm` clear errors, request error and sign-in values (AUTH-UX-1) |

### Sign Up Step 2

| State | Presentation |
| --- | --- |
| Arrival (empty) | Zero alerts/red errors; amber username and email hints; amber password length rule; confirm hint only when a non-empty mismatch exists |
| Typing | Field error cleared; hints update by validity; password rule becomes neutral once 12–128 chars |
| Invalid submit | Red errors for username, email, password and terms (four with empty fields), red borders and icons |
| Valid submit | API request; backend error remains a red alert |
| Mode/step change | Errors and request error cleared |

### Forgot Password / Reset Password

- Forgot Password: email hint amber until the value is a valid address; red on
  invalid submit; editing clears the red state.
- Reset Password: length rule amber until the 12–128 policy is met, then
  neutral; red error on invalid submit; mismatch hint amber when both fields are
  filled and differ, red on submit.

## Files changed

- `src/styles/globals.css` — warning tokens; amber helper and red error styling;
  auth alert icon layout; removed the now-unused password-rule class.
- `src/components/ui/primitives.tsx` — `Field` gained `helperTone` and `invalid`
  props, amber hint rendering with icon, red error state with icon and
  `data-state="error"`; same error markup for `M3Select` and `Checkbox`.
- `src/components/auth/AuthDialog.tsx` — controlled sign-in fields, per-field
  error clearing, amber hints, red-on-submit/server-error states, keyed footer
  actions and OBS-8-1 guard.
- `src/components/auth/AuthPages.tsx` — amber hints and red-on-submit behaviour
  for Forgot Password and Reset Password; field-scoped errors.
- `src/components/auth/auth-validation-hints.test.tsx` (new) — Sign In amber →
  red, `401` red alert + mode clearing, OBS-8-1 for both account types, Forgot
  Password and Reset Password hint transitions.

No new locale keys were needed; existing `auth.validation.*` and
`auth.passwordRuleLength` strings are reused.

## Commands run

pnpm was not on `PATH`; the project-pinned pnpm 12.4.1 was run from
`/tmp/opencode` with Node 26.8.2
(`node /tmp/opencode/pnpm-install/package/bin/pnpm.mjs <script>`).

| Command | Result |
| --- | --- |
| `pnpm typecheck` | Pass |
| `pnpm lint` | Pass |
| `pnpm test` | Pass — 58 files, 287 tests |
| `pnpm check:tokens` | Pass |
| `pnpm check:i18n` | Pass — 619 keys checked |
| `pnpm check:api-keys` | Pass — 99 catalog keys |
| `pnpm build` | Pass |

`git status --short -- .` from `frontend/` shows only frontend paths; no path
starts with `../`. A pre-existing modification to the repo-root
`Untitled Document` (outside this workspace, timestamped before this session)
appears in the unscoped status and was not touched.
