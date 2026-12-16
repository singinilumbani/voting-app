# Design system and component showcase audit

## Run details

- Route: `/dev/components` (confirmed in `routes.json`).
- Browser: visible Chromium through `lib/browser-audit.mjs` (`headless: false`).
- Viewports: desktop 1280x800; mobile 390x844.
- Servers: backend `http://127.0.0.1:8787` and frontend `http://localhost:3000` were running; direct backend and frontend-proxied health returned HTTP 200.
- Runner: [`01-components.mjs`](./scripts/01-components.mjs). Machine-readable raw results are ignored in `.tmp/01-components-results.json`.
- No application files were edited for this audit.

## Desktop — 1280x800

| Component | Status | Findings |
| --- | --- | --- |
| Tokens and palette | PASS | CSS tokens match Platinum `#F0F5F8`, Alabaster Grey `#DADFE1`, Pacific Cyan `#2DAEEB`, Carbon Black `#1D2124`, and Red Ochre `#D62600`. Canvas and field/card surfaces render Platinum; inactive borders and disabled button render Alabaster; the primary button renders Pacific Cyan with Carbon text; error field border/text render Red Ochre. |
| Typography and icons | PASS | Body and all headings use Commissioner; a Commissioner face and Material Symbols Outlined face are loaded. No broken images/icons or raw i18n keys. |
| Buttons | PASS | Filled, tonal, outlined, text, destructive, FAB, leading-icon, and trailing-icon buttons were clicked. Loading and Disabled are disabled as expected. |
| Outlined fields and password | PASS | Name label remains visible in its floating position (12px, absolute). Focus border reaches Pacific Cyan `rgb(45, 174, 235)`. Show/Hide password switches `password → text → password`. Error field uses Red Ochre. |
| Share link field | VISUAL ISSUE | The `https://example.test/vote` value is clipped in the screenshot: 185px text width versus 68px available inside the input. |
| Tabs | PASS | Clicking Details changes the selected tab from Overview and shows “Details panel content.” |
| Selected chip | VISUAL ISSUE | Clicking Selected filter leaves `aria-pressed="true"` unchanged; this showcase chip is wired to a no-op handler. |
| Snackbar | BROKEN | One “Changes saved” Snackbar is already visible before clicking Show snackbar; clicking creates a second `.ui-snackbar`. Both occupy the same fixed position and overlap, obscuring showcase content near the viewport bottom. |
| Dialogs and sheets | PASS | Confirmation, notice, form, typed confirmation, bottom sheet, and modal opened; each closed with Escape. Backdrop filter is `blur(4px)`. No dialog overflow. |
| Layout and network | BROKEN | No horizontal overflow, clipped element text (the Share link input is reported separately), broken images, page exceptions, or failed-request events. One console error: `Failed to load resource: the server responded with a status of 404 (Not Found)` at `http://localhost:3000/favicon.ico` (line 0, column 0); Playwright recorded no matching response event. No hydration warning. |

Screenshots: [initial desktop](./screenshots/components-desktop.png), [Snackbar interaction](./screenshots/components-desktop-snackbar.png), [bottom sheet](./screenshots/components-desktop-bottom-sheet.png), [modal](./screenshots/components-desktop-modal.png).

## Mobile — 390x844

| Component | Status | Findings |
| --- | --- | --- |
| Tokens and palette | PASS | CSS token values and rendered canvas/surface, primary button, disabled state, and error colors match the expected palette, as on desktop. |
| Typography and icons | PASS | Body and headings use Commissioner; Commissioner and Material Symbols Outlined fonts are loaded. No broken images/icons or raw i18n keys. |
| Buttons | PASS | All enabled variants were clicked; disabled Loading and Disabled controls remain disabled. Buttons wrap into rows without horizontal overflow or clipped labels. |
| Outlined fields and password | PASS | Name label is visible/floating; focus border reaches Pacific Cyan `rgb(45, 174, 235)`. Password visibility toggles correctly. Error field and error text use Red Ochre. |
| Share link field | VISUAL ISSUE | The `https://example.test/vote` value is clipped in the screenshot: 185px text width versus 102px available inside the input. |
| Tabs | PASS | Clicking Details selects it and replaces the Overview panel content. |
| Selected chip | VISUAL ISSUE | Clicking Selected filter leaves `aria-pressed="true"` unchanged because the showcase click handler is a no-op. |
| Snackbar | BROKEN | One Snackbar is already visible before interaction; clicking Show snackbar creates a second at the same fixed position. They overlap and obscure page content at the bottom of the mobile viewport. |
| Dialogs and sheets | PASS | All six dialog/sheet examples opened and closed with Escape. Backdrop filter is `blur(4px)`. The bottom sheet and modal fit within the 390px viewport; no internal overflow. |
| Layout and network | PASS | No horizontal overflow, clipped element text (input clipping is reported separately), broken images, console errors/warnings, page exceptions, failed requests, or hydration warnings. |

Screenshots: [initial mobile](./screenshots/components-mobile.png), [Snackbar interaction](./screenshots/components-mobile-snackbar.png), [bottom sheet](./screenshots/components-mobile-bottom-sheet.png), [modal](./screenshots/components-mobile-modal.png).

## Console, requests, and layout summary

- Desktop console error: `Failed to load resource: the server responded with a status of 404 (Not Found)` from `http://localhost:3000/favicon.ico`. The browser console reported it, although Playwright’s response and request-failure event arrays did not contain a matching entry.
- Mobile: no console errors or warnings.
- Both viewports: no uncaught `pageerror`, hydration warning, failed request, captured HTTP error response, horizontal overflow, broken image, or raw i18n key.
- The Share link input is the only clipped text-like content detected. Its full URL is longer than the rendered input width at both viewports.
- Email delivery/verification is not involved in this showcase audit.

## Worktree scope

This audit created files only inside `integration/ui-audit/`. `git status --short` also shows the earlier, still-uncommitted frontend provider fix and its regression test from the previous request; those files were not edited by this audit.
