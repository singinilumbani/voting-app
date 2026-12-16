# UI-3: Dashboard and Account Audit

## Environment

| Check | Result |
|---|---|
| Backend `/api/v1/health` | HTTP 200 |
| Frontend | HTTP 200 |
| Browser | Visible Chromium via `browser-audit.mjs` |
| Test host | Verified local test account; identifier omitted |

## Page and viewport results

| Section | Desktop (1280×800) | Mobile (390×844) | Notes |
|---|---|---|---|
| Dashboard empty state | VISUAL ISSUE ([screenshots/03-dashboard-empty-desktop-desktop.png](./screenshots/03-dashboard-empty-desktop-desktop.png)) | VISUAL ISSUE ([screenshots/03-dashboard-empty-mobile-mobile.png](./screenshots/03-dashboard-empty-mobile-mobile.png)) |
| Navigation | PASS ([screenshots/03-dashboard-empty-desktop-desktop.png](./screenshots/03-dashboard-empty-desktop-desktop.png)) | PASS ([screenshots/03-dashboard-empty-mobile-mobile.png](./screenshots/03-dashboard-empty-mobile-mobile.png)) |
| Profile and account settings | PASS ([screenshots/03-profile-desktop-desktop.png](./screenshots/03-profile-desktop-desktop.png)) | PASS ([screenshots/03-profile-mobile-mobile.png](./screenshots/03-profile-mobile-mobile.png)) |
| Billing placeholder | PASS ([screenshots/03-billing-desktop-desktop.png](./screenshots/03-billing-desktop-desktop.png)) | PASS ([screenshots/03-billing-mobile-mobile.png](./screenshots/03-billing-mobile-mobile.png)) |
| Logout and protected-route guard | PASS | N/A | Logout HTTP 204; redirected home: true; after requesting `/host`, final path `/`. |

## Interaction checks

- **Empty state:** Create Voting Session button present; floating `+` rendered: false; graphic style: `{"color":"rgb(29, 33, 36)","opacity":1,"fontSize":"24px"}`.
- **Empty-state visual defect:** the vote icon renders Carbon Black at full opacity and 24px instead of a low-opacity Alabaster Grey graphic. The dashboard-specific `material-symbols-rounded` CSS does not match the `material-symbols-outlined` icon class.
- **Desktop navigation:** Navbar visible: true; Profile link: true; Logout button: true.
- **Mobile menu:** button visible: true; CSS positioning: `{"position":"fixed","top":8,"left":8}`; menu links/buttons visible: true; menu position: `{"top":8,"left":8}`; backdrop: `{"background":"rgba(29, 33, 36, 0.4)","filter":"blur(4px)"}`; closes on Escape: true; closes on backdrop tap: true. Screenshot: [screenshots/03-mobile-navigation-open.png](./screenshots/03-mobile-navigation-open.png).
- **Profile:** account tier visible; change-password inputs visible; delete dialog opened and cancelled without submitting.
- **Billing:** disabled notice visible on both sizes; PayChangu text present: false; failed payment-related requests: 0.

## Runtime and network findings

- Console warnings/errors: 1
  - error: Failed to load resource: the server responded with a status of 404 (Not Found)
- Uncaught page errors: 0
- Failed requests: 0
- HTTP errors (>=400): 0
- Raw i18n keys: 0

Expected behavior note: the post-logout protected-route check may produce an unauthenticated session response while redirecting to the public landing page; it is not treated as an application failure.

## Screenshots

- Dashboard: [desktop](./screenshots/03-dashboard-empty-desktop-desktop.png), [mobile](./screenshots/03-dashboard-empty-mobile-mobile.png)
- Profile: [desktop](./screenshots/03-profile-desktop-desktop.png), [mobile](./screenshots/03-profile-mobile-mobile.png)
- Delete confirmation (opened, then cancelled): [desktop](./screenshots/03-profile-delete-dialog-desktop.png), [mobile](./screenshots/03-profile-delete-dialog-mobile.png)
- Billing: [desktop](./screenshots/03-billing-desktop-desktop.png), [mobile](./screenshots/03-billing-mobile-mobile.png)
- Mobile navigation: [menu open](./screenshots/03-mobile-navigation-open.png)
