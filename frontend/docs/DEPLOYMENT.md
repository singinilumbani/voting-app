# Beta deployment

## Vercel project setup

Create a Vercel project manually:

1. Import `singinilumbani/voting-app` in the Vercel dashboard.
2. Set **Root Directory** to `frontend`.
3. Set the Framework Preset to **Next.js**.
4. Set the production branch to `dev`.
5. Enable Preview Deployments for pull requests.
6. Deploy only after the beta Worker URL and environment values are available.

Do not deploy from this repository workspace yourself.

## Beta environment variables

Add these in **Project Settings > Environment Variables**:

| Variable | Purpose | Local | Beta | Official | Secret |
| --- | --- | --- | --- | --- | --- |
| `NEXT_PUBLIC_ENV` | Public environment label | `development` | `staging` | `production` | No |
| `NEXT_PUBLIC_APP_URL` | Public frontend origin | `http://localhost:3000` | Beta frontend origin | Official frontend origin | No |
| `NEXT_PUBLIC_API_MODE` | Proxy, direct, or local mock mode | `proxy` (or `mock` locally) | `proxy` | `proxy` | No |
| `NEXT_PUBLIC_API_URL` | Direct backend origin | `http://localhost:8787` or unset | Unset in proxy mode | Unset in proxy mode | No |
| `API_PROXY_TARGET` | Worker origin for server rewrites | `http://localhost:8787` | Beta Worker URL | Official Worker URL | No |
| `API_PROXY_SECRET` | Server-to-Worker shared secret | Optional local value | Recommended beta value | Recommended official value | Yes |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | Cloudinary delivery cloud name | Local/test cloud name | Beta cloud name | Official cloud name | No |
| `NEXT_PUBLIC_ENABLE_MOCKS` | Browser MSW initialization | `true` or `false` | `false` | `false` | No |
| `NEXT_PUBLIC_ENABLE_PAYMENTS` | Enables payment UI/network code | `false` | `false` | `false` until integration | No |
| `MOCK_PUBLIC_CONFIG` | Server Lighthouse public-config mock | `1` only outside production | Optional unset/`0` | Must be unset/`0` | No |
| `PLAYWRIGHT_APP_URL` | Playwright target frontend | `http://localhost:3000` | Optional | Optional | No |
| `PLAYWRIGHT_API_BASE` | Playwright target backend | `http://localhost:8787` | Optional | Optional | No |
| `PLAYWRIGHT_CLOUDINARY_MODE` | E2E Cloudinary mock or real mode | `mock` | `mock` or `real` | `mock` or `real` | No |
| `LIGHTHOUSE_APP_URL` | Lighthouse target URL | `http://localhost:3000` | Optional external run | Optional external run | No |
| `LIGHTHOUSE_SERVER` | Lighthouse starts or uses external server | `local` | Optional external | Optional external | No |

Replace placeholder origins before deployment. Never put secrets in
`NEXT_PUBLIC_*` values.

When `API_PROXY_SECRET` is configured, the frontend sends `x-proxy-secret`
only on `/api/v1/*` requests. Generate the value outside the frontend and set
the exact same value as `PROXY_SHARED_SECRET` on the Worker. If the frontend
secret is missing, no header is sent and one startup warning is emitted.

## Ignoring unchanged frontend builds

Because the frontend is the repository's workspace root for this project, use
Vercel's **Ignored Build Step** setting. Set it to the command:

```sh
git diff HEAD^ HEAD --quiet -- .
```

Vercel documentation describes unchanged monorepo builds and automatic skipping
behavior, and project builds provide an Ignored Build Step setting for custom
control:

- https://vercel.com/docs/builds/configure-a-build
- https://vercel.com/docs/monorepos
- https://vercel.com/docs/deployments/skipping-a-build

In shell terms, exit `0` to skip and exit `1` to build. `git diff` checks whether
the last commit changed files under the configured frontend project root.
Confirm this command in Vercel project settings before relying on it.

The current Vercel syntax is verified from the official static configuration
documentation for `ignoreCommand` in `vercel.json`. Confirm the setting in the
Vercel project dashboard after deployment:

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "ignoreCommand": "git diff HEAD^ HEAD --quiet -- ."
}
```

## Hobby plan

Vercel Hobby is suitable only for personal, non-commercial use. The app is a
closed beta, not a production commercial service yet. Before charging hosts,
collecting payments, or promoting the app commercially, upgrade to a paid plan
and review the current Vercel limits for concurrent builds, bandwidth,
function execution, and deployment frequency.

## Custom domain

When funding and production approval are available:

1. Add the frontend domain in Vercel project settings.
2. Configure the DNS record shown by Vercel.
3. Set `NEXT_PUBLIC_APP_URL` to the final HTTPS origin.
4. Add the domain to backend CORS and `COOKIE_DOMAIN` configuration.
5. Verify SSL, host auth cookies, public links, API proxying, and Cloudinary.

## Copy the CI workflow

Copy:

```text
frontend/ci/github-workflows/frontend-ci.yml
```

to:

```text
.github/workflows/frontend-ci.yml
```

Then commit the workflow at the repository root. This frontend workspace does
not create `.github/` itself.
