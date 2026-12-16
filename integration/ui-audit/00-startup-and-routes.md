# UI audit startup and route inventory

## Startup checks

| Check | Result | Evidence |
| --- | --- | --- |
| Node.js | FAIL | Found v26.13.1; expected major version 22. |
| pnpm | PASS | v12.4.1. |
| Backend `.env.local` | PASS | Present. Variable names: `APP_ENV`, `DB_DRIVER`, `DATABASE_URL`, `TEST_DATABASE_URL`, `TOKEN_HMAC_SECRET`, `SESSION_SECRET`, `ENABLE_EMAIL_VERIFICATION`, `FRONTEND_URL`, `CORS_ORIGINS`, `COOKIE_DOMAIN`, `PASSWORD_HASH_ITERATIONS`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `EMAIL_PROVIDER`, `EMAIL_FROM`, `BREVO_API_KEY`, `DEMO_HOST_PASSWORD`. Values were not displayed. |
| Frontend `.env.local` | PASS | Present. Variable names: `NEXT_PUBLIC_ENV`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_API_MODE`, `API_PROXY_TARGET`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `NEXT_PUBLIC_ENABLE_PAYMENTS`, `NEXT_PUBLIC_ENABLE_MOCKS`. Values were not displayed. |
| Backend and proxy port alignment | PASS | Backend listener configured for port 8787; frontend proxy target resolves to the same port and is local HTTP. |
| Playwright package | PASS | Playwright 1.65.1 is available through the frontend package installation. |
| Backend dev server | PASS | Listening at `http://127.0.0.1:8787` (port 8787). |
| Frontend dev server | PASS | Listening at `http://localhost:3000` (port 3000). |
| Direct backend health | PASS | `GET http://127.0.0.1:8787/api/v1/health` returned HTTP 200. |
| Frontend-proxied health | PASS | `GET http://localhost:3000/api/v1/health` returned HTTP 200. |
| Landing runtime error | PASS (fixed) | Visible Chromium now renders the landing page without the `QueryClientProvider` runtime overlay. |
| Remaining landing console errors | FAIL | A generic 404 and Mock Service Worker initialization error remain; see the landing recheck below. |

### Startup blockers

- No blockers prevented startup. Node.js is v26.13.1, not the expected v22; both servers nevertheless started and passed their health checks.
- Email delivery and email verification are not implemented. Their absence is informational and is not considered a UI failure.

## Route discovery

Scanned all `page.tsx` files under `frontend/src/app` and compared them with `frontend/docs/screens.md`. The discovered route patterns are listed in [routes.json](./routes.json) (27 pages).

| Generation | Routes / notes |
| --- | --- |
| v4 host | `/host`, `/host/profile`, `/host/billing`, `/host/stations/new`, `/host/stations/[id]`, `/host/stations/[id]/edit`, and `/host/stations/[id]/[tab]` (documented tabs: overview, candidates, roster, analytics, settings). |
| v4 public poll | `/s/[publicId]`, `/s/[publicId]/vote`, `/s/[publicId]/ballot`, `/s/[publicId]/success`, `/s/[publicId]/results`. The inventory describes email plus invitation-token sign-in for Restricted mode. |
| v4 account flows | `/forgot-password`, `/check-email`, `/reset-password`, `/reset-success`, `/reset-link-expired`, `/verify-email-pending`, `/verify-email`, `/verify-email-verified`, `/verification-link-expired`. Email-related pages are routes only; sending and verification are not treated as audit failures. |
| Shared/utility | `/terms`, `/privacy`, `/maintenance`, `/offline`, `/dev/components`. |
| Older v3 candidates | None of the discovered paths indicate voter registration, an approval queue, or a mobile-only gate. Those are not present in the scanned `page.tsx` routes; the screen inventory describes roster/dispatch flows and settings without a mobile-only gate. |

`/host/stations/[id]/[tab]` is the actual filesystem route pattern for the named station tabs in the screen inventory. Not-found and framework error boundaries are documented in `screens.md` but are not `page.tsx` routes.

## Browser audit helper

The reusable helper is [browser-audit.mjs](./lib/browser-audit.mjs). It loads Playwright from the frontend installation, launches visible Chromium, and writes full-page screenshots to `integration/ui-audit/screenshots/`. Use `checkPage(page, { name, url, viewport })`, where `viewport` is `{ name, width, height }`. Returned evidence includes console errors/warnings, uncaught page errors, HTTP failures and failed requests, horizontal overflow, broken images, Commissioner font status, raw visible i18n keys, navigation errors, and the screenshot path.

## Landing-page fix and recheck

### Fix applied

The root layout rendered `SessionExpiredDialog` outside a React Query client, while the landing page and host layout each supplied their own `AppProviders`. The dialog's `useQueryClient()` therefore threw during rendering. `SessionExpiredDialog` now renders inside the existing [`AppProviders`](../../frontend/src/lib/query-provider.tsx) query client, sharing the cache used by the page; the root-level lazy dialog in [`LazyGlobalDialogs.tsx`](../../frontend/src/components/global/LazyGlobalDialogs.tsx) no longer mounts a second copy. A regression test in [`query-provider.test.tsx`](../../frontend/src/lib/query-provider.test.tsx) verifies the dialog receives and reads session state through that provider.

### Browser recheck

The helper was exercised on `/` at 1440x1000 in visible Chromium. Its initial failing screenshot is [landing-smoke-desktop.png](./screenshots/landing-smoke-desktop.png); the post-fix screenshot is [landing-fixed-desktop.png](./screenshots/landing-fixed-desktop.png).

| Check | Result | Evidence |
| --- | --- | --- |
| Navigation and screenshot | PASS | Page reached network idle and screenshot was written. |
| Horizontal overflow | PASS | `document.documentElement.scrollWidth` did not exceed the viewport width. |
| Broken images | PASS | None found. |
| Commissioner font | PASS | A loaded `Commissioner` face was present. |
| Raw i18n keys | PASS | None found in visible text. |
| Runtime rendering | PASS | No uncaught page errors; the `No QueryClient set` overlay is gone and the landing page content renders. |
| Console/network | FAIL | One generic resource 404 and `Mock service worker initialization failed. Invariant Violation: Failed to call "configure()" on the network: cannot configure an already enabled network.` No HTTP error response or failed request was returned in this smoke result. The MSW error is a remaining development issue, separate from the query-client fix. |

This is a startup/helper smoke test, not a complete page-by-page visual audit. The other routes remain to be inspected; station-specific and account-dependent screens may need valid local data or a session.

### Validation

- `pnpm --dir frontend typecheck` — PASS.
- `pnpm --dir frontend lint` — PASS.
- `pnpm --dir frontend test` — PASS (47 files, 189 tests).
- Focused query-provider regression test — PASS.

## Server state

Both dev server sessions remain running: backend `http://127.0.0.1:8787`, frontend `http://localhost:3000`. Direct and proxied health checks returned HTTP 200. Changes are limited to `integration/ui-audit/` and the targeted frontend provider/dialog files plus the regression test.
