# Frontend development

## Requirements

- Node.js 22 or newer (`.nvmrc` selects 22).
- pnpm 12.4.1, matching the `packageManager` field in `package.json`.

## Install and run

From the frontend workspace root:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the local URL printed by Next.js. The landing page introduces the
platform for university societies, churches, SACCOs, award hosts and SMEs.

## Checks

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm check:tokens
pnpm check:i18n
pnpm check:api-keys
pnpm check:roster-bundle
pnpm check:docs
pnpm check:static-secret
pnpm check:budgets
pnpm lighthouse:local
```

`pnpm test:watch` runs Vitest interactively. `pnpm format` formats application,
tooling, and the active frontend documentation files.

## Refresh backend copies

Run these commands from the repository root in PowerShell. The frontend root is
`L:\voting-app\frontend`; replace it with your checkout path if it differs.

```powershell
$backendRoot = "L:\voting-app\backend"
$frontendRoot = "L:\voting-app\frontend"

Copy-Item -LiteralPath "$backendRoot\docs\api.md" `
  -Destination "$frontendRoot\docs\api-reference.md" -Force
Copy-Item -LiteralPath "$backendRoot\docs\error-keys.md" `
  -Destination "$frontendRoot\docs\reference\error-keys.md" -Force
Copy-Item -LiteralPath "$backendRoot\src\shared" `
  -Destination "$frontendRoot\docs\reference\backend-shared" -Recurse -Force
Copy-Item -LiteralPath "$backendRoot\docs\test-vectors" `
  -Destination "$frontendRoot\docs\test-vectors" -Recurse -Force
```

`docs/api-reference.md` is the canonical frontend API reference. Refresh it
from `backend/docs/api.md`; do not copy the retired `docs/reference/api.md`.
Run `pnpm check:docs` after refreshing copies to verify local Markdown links.

## End-to-end tests

E2E tests use Playwright against a frontend and backend that you start yourself.
They never start or reset the backend and never run as part of `pnpm test`.

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm test:e2e
```

Configure alternate locations through environment variables:

```dotenv
PLAYWRIGHT_APP_URL=http://localhost:3000
PLAYWRIGHT_API_BASE=http://localhost:8787
```

By default the Playwright config starts the frontend only when
`PLAYWRIGHT_APP_URL` is unset or points to `http://localhost:3000`. It never
starts or resets the backend.

The test projects use a Pixel 7 mobile viewport and Desktop Chrome. Test data
uses unique usernames and station names. Playwright creates data but
deliberately does not delete it.

Set `ENABLE_EMAIL_VERIFICATION=false` on the target backend for E2E runs. If
signup reports email verification required, Playwright skips the journey with
a clear message instead of waiting indefinitely.

Cloudinary in E2E uses `PLAYWRIGHT_CLOUDINARY_MODE=mock` by default. Mock mode
intercepts both the sign endpoint and Cloudinary upload request. Set
`PLAYWRIGHT_CLOUDINARY_MODE=real` to use the real backend sign endpoint; the
browser upload request is also not intercepted, so the test requires working
backend Cloudinary variables and a live mockable upload environment.

If `/api/v1/health` is not reachable at `PLAYWRIGHT_API_BASE`, all E2E specs
skip with a clear backend-not-reachable message. The Restricted
roster-to-ballot browser journey remains skipped until the backend integration
pack provides its development-only test email outbox; API-level integration
coverage is expected from that pack. Common setup issues:

- Frontend or API origin is wrong.
- Credentialed CORS is missing `PLAYWRIGHT_APP_URL`.
- The backend requires email verification or Cloudinary configuration.
- Playwright Chromium is not installed. Run
  `pnpm exec playwright install chromium`.

## Environment

Create `.env.local` in the frontend root for local-only values. Do not commit
this file. Select one API mode:

```dotenv
# Same-origin requests through the Next.js rewrite
NEXT_PUBLIC_API_MODE=proxy
API_PROXY_TARGET=http://localhost:8787
# Optional server-only shared secret for the API proxy
API_PROXY_SECRET=

# Or call the API origin directly from the browser
# NEXT_PUBLIC_API_MODE=direct
# NEXT_PUBLIC_API_URL=http://localhost:8787

# Or use browser mocks (exclusive with proxy/direct API mode)
# NEXT_PUBLIC_API_MODE=mock
# NEXT_PUBLIC_ENABLE_MOCKS=true

# Set true to use the built-in MSW browser handlers during development
NEXT_PUBLIC_ENABLE_MOCKS=false
NEXT_PUBLIC_ENV=development
```

Replace the example host/port with the local API URL printed by the backend
development server. `API_PROXY_TARGET` is server-only and is used only in proxy
mode. Next.js rewrites `/api/v1/*` to that target; rewritten responses,
including `Set-Cookie`, are returned through the same-origin response.
If `API_PROXY_SECRET` is set, the frontend proxy adds `x-proxy-secret` to
`/api/v1/*` requests. The value is server-only and is never exposed to browser
bundles. If it is missing, the header is omitted and the frontend emits one
warning; the backend falls back to its default behavior.
`NEXT_PUBLIC_API_URL` is required in direct mode and must be an origin accepted
by the backend's credentialed CORS allowlist.

## API mocks

Set both `NEXT_PUBLIC_API_MODE=mock` and `NEXT_PUBLIC_ENABLE_MOCKS=true` in
`.env.local`, then restart `pnpm dev` to start the MSW browser worker. Mock mode
is restricted to development/test and is mutually exclusive with proxy/direct
API mode. It serves host auth and public station examples without requiring the backend.
Set the mode to `proxy` or `direct` and disable mocks to use the configured API.
Vitest uses the same handlers through the Node MSW server.

## Running against the backend

Start the backend using its own development instructions, then set
`API_PROXY_TARGET` when using proxy mode, or set `NEXT_PUBLIC_API_URL` and
`NEXT_PUBLIC_API_MODE=direct` for direct mode, then restart the frontend. The
documented health endpoint is `/api/v1/health` (see
[the refreshed API reference](./api-reference.md)).

The spreadsheet parser is loaded only when the Restricted roster import step
is used. After a production build, `pnpm check:roster-bundle` verifies that
ExcelJS is absent from every route's first-load JavaScript and reports the
wizard routes' bundle sizes.

Server components can use `serverApiFetch` from `src/lib/api/server.ts`; it
forwards the incoming request's `Cookie` header. The API proxy target is read
only by the Next.js server configuration and is not exposed as a public
environment variable.

## Project conventions

- Keep UI messages in `src/locales/en.json`.
- Put shared UI in reusable components under `src/components/`.
- Place MSW request handlers under `src/mocks/`.
- Do not commit `.env.local`, generated build output, or dependencies.
