# FIX-UI-R9-F1 — Visible uploads, candidate actions, category context, and link affordances

- **Date:** 2026-12-21
- **Scope:** `frontend/` only
- **Status:** Complete; all checks pass.

## Working-tree note

The working tree already contained uncommitted Round 9 UI changes when this session
started (file mtimes preceded this session). Those changes were reviewed, kept,
and completed rather than overwritten. They are listed separately at the end so
the final state is easy to review.

## Palette tokens and contrast rationale

Existing palette tokens used:

| Token | Value | Use |
| --- | --- | --- |
| `--color-pacific` | `#2daeeb` | Blue upload button background |
| `--color-carbon` | `#1d2124` | Text/icon on blue; text on white |
| `--color-platinum` | `#f0f5f8` | White-equivalent button surface |
| `--color-alabaster` | `#dadfe1` | Base border token |
| `--color-surface-level-1/2/3` | platinum/carbon mixes | Hover and pressed surfaces |
| `--color-state-hover` / `--color-state-pressed` | carbon overlays | Button interaction overlays |

One palette-derived token was added in `src/styles/globals.css`:

```css
--color-pacific-strong: color-mix(in srgb, var(--color-pacific) 88%, var(--color-carbon));
```

It is a darker blue made only from existing palette tokens, used for upload-button
hover/active states.

**Upload button contrast (WCAG 2.x, normal text):**

| Foreground / background | Ratio | Result |
| --- | --- | --- |
| Carbon `#1d2124` on Pacific `#2daeeb` | **6.46:1** | Pass (AA/AAA normal text) |
| Carbon on Pacific Strong (hover base) | **5.30:1** | Pass |
| Carbon on Pacific Strong + 8% hover overlay | **4.69:1** | Pass |
| Carbon on Pacific Strong + 10% pressed overlay | **4.58:1** | Pass |
| Platinum on Pacific | 2.29:1 | Rejected — not used |

Carbon Black is therefore the upload-button foreground; Platinum/white would not
have been readable. The candidate Edit button uses Platinum (white equivalent)
with Carbon text: **14.76:1**.

## What changed

### Shared styles and primitives

- `src/styles/globals.css`
  - Added `--color-pacific-strong`.
  - `.ui-upload-trigger`: Pacific background, Carbon text/icon, Carbon border,
    darker blue hover/active, level-1 shadow.
  - `.ui-button--surface`: white (`platinum`) surface, Carbon text, crisp border,
    hover fill, pressed fill, shadow.
  - `.ui-button--outlined`: stronger border (`carbon`/`platinum` mix) and Carbon
    border on hover.
  - `.ui-button--text`: underlined, bold link affordance with hover fill.
  - `.ui-button:focus-visible`: Carbon 3px outline plus state overlay (the global
    Pacific ring was invisible on a Pacific button).
  - `.ui-icon-button`: visible bordered surface treatment (password show/hide,
    chip remove) plus a compact 40px variant.
  - `.ui-link-button`: 44px target, bold 2px underline, hover fill.
  - `.app-nav-link`: 48px target, bold underline, hover fill for desktop/mobile nav.
  - `.ui-dialog__subtitle`: 1.125rem, weight 700, `overflow-wrap: anywhere`.
  - `.station-image-uploader__input` visually hidden; `.sr-only` utility.
  - `.station-card__go` affordance on dashboard cards; `.ui-tab:hover`; stronger
    chip border.
- `src/components/ui/primitives.tsx`
  - Chip remove control now uses `ui-icon-button ui-icon-button--compact`.
- `src/locales/en.json`
  - Added `station.openCard` ("Open station").

### Image upload buttons (all usages)

- `src/components/host/ImageUploader.tsx`
  - The trigger is a real `<button type="button">` (`M3Button`) with a visible
    upload icon (`material-symbols-outlined`, `aria-hidden`), the translated
    visible label, disabled/loading spinner state, and keyboard activation.
  - File input is visually hidden but associated through a wrapping `<label
    htmlFor>` plus `aria-label`; the native "Choose File" control no longer shows.
  - Remove remains a separate outlined button.
  - Cloudinary signed-upload logic, `t_<name>` delivery, snake_case `FormData`,
    and sanitized error logging were left untouched.
- Routes that inherit the uploader: wizard Step 1 group logo
  (`/host/stations/new`, `/host/stations/[id]/edit`), Add/Edit Candidate modal in
  the wizard and in `/host/stations/[id]/candidates`. `/dev/components` does not
  render `ImageUploader`.

### Candidate edit actions

- `src/components/host/StationWizard.tsx` — candidate Edit keeps the white/black
  `surface` variant with `edit` icon, visible "Edit" label and unique
  `aria-label="Edit candidate <name>"`; candidate Delete now also has a unique
  accessible name.
- `src/components/host/StationDetail.tsx` (pre-existing working-tree change) —
  candidate Edit uses the same `surface` variant and unique label.
- `src/components/host/RosterTable.tsx` — roster member Edit now uses the same
  white/black surface button; Resend/Cancel are outlined.

### Add/Edit Candidate modal

- `src/components/host/CandidateEditorDialog.tsx`
  - Parent category is rendered as `<strong>` inside the dialog subtitle:
    `Category: <name>` via the existing translated `station.parentCategory` key.
  - Styled bold and larger than body copy, wrapping long names safely.
  - Uses the upgraded blue upload button.

### Email-verification-sent modal/screen and auth links

- `src/components/auth/AuthPages.tsx` (pre-existing working-tree change) and its
  routes: `/verify-email-pending`, `/check-email`, `/verify-email`,
  `/verify-email-verified`, `/verification-link-expired`, `/reset-password`,
  `/reset-success`, `/reset-link-expired`, `/forgot-password`.
  - Resend, Back to Sign In, Try again and reset actions are filled/outlined
    `M3LinkButton`/`M3Button` controls with icons; no clickable text remains.
- `src/components/auth/AuthDialog.tsx` (pre-existing) — mode switches, Dismiss,
  Go back, Forgot password and Terms/Privacy links are visible buttons/links.
  Validation hint colouring was not touched.

### App-wide clickable-text audit

- Navigation: `DesktopNavBar.tsx`, `NavMenuModal.tsx` (pre-existing) now use
  `app-nav-link` styling.
- `/host` dashboard: `StationDashboard.tsx` card shows a visible "Open station"
  pill with a chevron.
- `/host/profile`: tier-notice Go back is outlined (`HostPages.tsx`).
- `/host/billing`: back link and payment-gate choices are real buttons
  (`BillingPage.tsx`, `PaymentGateDialog.tsx`, pre-existing).
- Analytics: audit-drawer Close and Export CSV are visible controls
  (`StationAnalytics.tsx`).
- Roster/Dispatch: Resend, Edit and Cancel are real visible buttons
  (`RosterTable.tsx`, `DispatchPanel.tsx`).
- Voter ballot: Re-enter, Go back and per-category Edit are outlined buttons
  (`BallotExperience.tsx`).
- Status pages (`StatusPage.tsx`, pre-existing): home action is a link button.
- Legal pages (`LegalPlaceholder.tsx`, pre-existing): Back to sign in is a link
  button.

## Tests added/updated

- `src/components/host/ImageUploader.test.tsx`
  - Upload trigger is a semantic button with an `upload` icon for both candidate
    photo and group logo, and clicking it invokes the file input.
  - Remove stays a distinct outlined action.
  - Existing label-association test now passes with the label-wrapped input.
- `src/components/host/CandidateEditorDialog.test.tsx` (new)
  - Category subtitle is a `<strong>` in the dialog subtitle.
  - CSS assertions for 700 weight, 1.125rem size, wrapping.
  - Blue upload button with upload icon.
  - Long category names render without truncation.
- `src/components/host/StationWizard.test.tsx`
  - Category name appears in the candidate dialog.
  - Candidate rows expose unique Edit buttons with visible "Edit" text.
- `src/components/auth/AuthPages.test.tsx`
  - Confirmation-page sign-in links are real `<a>` elements.
  - Verification-pending Resend is a real `<button>`; Back to sign in is a real
    `<a>`; cooldown status is announced.
- `src/components/interactive-semantics.test.ts` (new)
  - Static guard: no `<span|div|p onClick>` and no fake button/link roles on
    non-interactive text elements anywhere in `src/`.

Existing Cloudinary, AUTH-UX-1/2/3, `/?auth=signin`, Suspense and roster tests
continue to pass.

## Commands run

pnpm was not on `PATH` in this environment. The project-pinned pnpm 12.4.1 was
bootstrapped under `/tmp/opencode` and run with Node 26.8.2
(`node /tmp/opencode/pnpm-install/package/bin/pnpm.mjs <script>`):

| Command | Result |
| --- | --- |
| `pnpm typecheck` | Pass |
| `pnpm lint` | Pass |
| `pnpm test` | Pass — 57 files, 281 tests |
| `pnpm check:tokens` | Pass |
| `pnpm check:i18n` | Pass — 612 keys checked |
| `pnpm check:api-keys` | Pass — 99 catalog keys |
| `pnpm build` | Pass — all routes compiled |

`git status --short` from `frontend/` shows only paths under the frontend
workspace; no path starts with `../`.

## Pre-existing uncommitted Round 9 changes kept in the tree

These files were already modified before this session and were not overwritten:
`src/components/auth/AuthDialog.tsx`, `AuthPages.tsx`, `LandingPage.tsx`,
`LegalPlaceholder.tsx`, `src/components/global/StatusPage.tsx`,
`src/components/host/BillingPage.tsx`, `PaymentGateDialog.tsx`,
`StationDetail.tsx`, `src/components/ui/dialogs.tsx`,
`src/components/layout/DesktopNavBar.tsx`, `NavMenuModal.tsx`.
