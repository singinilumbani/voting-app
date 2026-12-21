# FIX-UI-R8-F1: Auth Modal UX

Date: 2026-12-21

## Goal

Fix three auth-modal regressions found during manual login/signup testing:

- `AUTH-UX-1`: a failed Sign In error leaked into Sign Up and other screens.
- `AUTH-UX-2`: typing in Email moved focus and keystrokes into Username.
- `AUTH-UX-3`: Sign Up Step 2 rendered `"Step 2 of 2"` twice.

## Root causes

### AUTH-UX-1 — stale invalid-credentials error

`AuthDialog` rendered `requestError` once at the modal children root, above every
screen branch. Any active screen therefore rendered the same error banner.
Mode and step transitions called `setScreen(...)` directly without clearing
`requestError`; only form submission cleared it. A failed Sign In therefore
stayed visible through tier selection and the account-type notice until the
next Sign Up submit reset it.

Fix: request errors are now tagged with the screen that produced them
(`signin` or `signup`) and rendered only inside that screen's form. Every mode
and step transition goes through `changeScreen`, which clears form and request
errors. Closing resets feedback, and reopening the dialog also resets screen,
feedback, and loading state. Editing an input clears the current request error.

### AUTH-UX-2 — Email keystrokes landing in Username

The reusable input was not mis-bound: `AuthDialog` had unique `useId()` input
IDs, correct `htmlFor` targets, and separate `email` / `username` state.

The actual cause was the modal focus effect. `M3ModalDialog` ran its initial
focus effect with dependencies `[open, onClose]`. `AuthDialog` defines `close`
inline, so its identity changed on every render. Every keystroke in the
controlled Email input updated state, re-rendered the dialog, produced a new
`onClose`, and re-ran the focus effect. That effect always focused the first
focusable element in the dialog — Username. Focus was stolen back to Username
after the first Email keystroke, so the remaining characters were typed there.
The same bug affected Sign In password typing and any other dialog input.

Fix: `M3ModalDialog` now keeps the latest `onClose` in a ref for the Escape
handler, and the focus/focus-trap effect depends only on `open` and an optional
`focusKey`. `AuthDialog` passes the current screen as `focusKey`, so initial
focus runs once when the dialog opens or the step changes, and focus is
restored only when it closes. Re-renders caused by typing no longer move focus.

### AUTH-UX-3 — duplicate `"Step 2 of 2"`

The dialog title already rendered `t("auth.signupStep2")` as the modal heading,
and the Sign Up form rendered the same translation again in a paragraph.
Removing the paragraph leaves exactly one step indicator. Step 1 was already
rendered only in the dialog title, so it had no duplicate.

## Files changed

- `src/components/auth/AuthDialog.tsx`
- `src/components/ui/dialogs.tsx`
- `src/components/auth/auth-modal-ux.test.tsx` (new)
- `package.json`
- `pnpm-lock.yaml`
- `docs/implementation-log/FIX-UI-R8-F1-auth-modal-ux.md` (new)

## Tests added

`src/components/auth/auth-modal-ux.test.tsx` uses
`@testing-library/user-event` for real focus and keyboard input and covers:

- Failed Sign In error appears, then is absent on Sign Up Step 1, the
  account-type notice, and Sign Up Step 2.
- Returning to Sign In and closing/reopening the dialog keep the error cleared.
- Opening Forgot Password from a failed Sign In clears the error and closes the
  dialog.
- Both Temporary and Long-Term Sign Up Step 2 paths have unique input IDs,
  labels resolving to their own controls, and one label per input.
- Clicking Email and typing keeps focus and value in Email while Username stays
  empty; then clicking Username and typing leaves Email unchanged.
- Sign In username/password typing stays isolated.
- Forgot Password email focus stays put while typing.
- Step 1 and Step 2 each render exactly one step indicator.

## Commands run

- `pnpm add -D @testing-library/user-event`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- `pnpm check:tokens`
- `pnpm check:i18n`
- `pnpm check:api-keys`
- `pnpm build`

## Test results

- `pnpm typecheck`: passed
- `pnpm lint`: passed
- `pnpm test`: 55 test files passed, 271 tests passed
- `pnpm check:tokens`: passed
- `pnpm check:i18n`: passed (607 keys checked)
- `pnpm check:api-keys`: passed (99 catalog keys)
- `pnpm build`: passed (Next.js 16.4.5, 32 static pages generated)

The full test run still prints pre-existing jsdom `HTMLCanvasElement
getContext()` notices from unrelated tests; there were no test failures.

## Regression notes

- `/?auth=signin` deep-link behavior is unchanged; `LandingPage` was not
  modified.
- Suspense boundaries were not modified.
- Email verification pages and flow were not modified.
- All user-facing copy still comes from `src/locales/en.json`; no new strings
  were added.
- No theme tokens or fonts were changed.
- Changes remain uncommitted for review.
