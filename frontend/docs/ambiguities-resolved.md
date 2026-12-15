# Resolved ambiguity register

## Owner action checklist

- [ ] Set `API_PROXY_SECRET` on the frontend deployment and the identical value as `PROXY_SHARED_SECRET` on the Worker.
- [ ] Supply the beta Worker URL and beta frontend origin in Vercel.
- [ ] Supply `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` and Cloudinary sign/preset configuration.
- [ ] Set `ENABLE_EMAIL_VERIFICATION=false` on the backend E2E target.
- [ ] Confirm the Vercel plan, build limits, ignore command and project settings.
- [ ] Run Lighthouse on deployed public routes and record production scores.
- [ ] Run first-load budget measurement on the deployed build and record production numbers.
- [ ] Supply `docs/reference/backend-shared/` if exact source-level shared-module parity is required.
- [ ] Load-test the 2,500-member roster ceiling.

## Resolution map

| Ambiguity | Resolution | Implementation | Proof |
| --- | --- | --- | --- |
| API reference location | Canonical `docs/api-reference.md` | [docs/api-reference.md](./api-reference.md) | FIX-F1 log |
| Backend shared module parity | Backend copy wins after refresh | [src/lib/shared/](../src/lib/shared/) | FIX-F2 and shared vector tests |
| Restricted roster replaces registration | Implemented | [RosterImportStep](../src/components/host/RosterImportStep.tsx), [RosterTable](../src/components/host/RosterTable.tsx) | Roster unit tests |
| Approval queue and registration screens | Removed | [station-detail tabs](../src/lib/host/station-detail-tabs.ts), route smoke tests | E2E 404 smoke and tab tests |
| DRAFT/OPEN/CLOSED statuses | Implemented | [StationDashboard](../src/components/host/StationDashboard.tsx), [station schemas](../src/lib/api/schemas.ts) | Status/dashboard tests |
| Server DRAFT discard | Implemented | [StationWizard](../src/components/host/StationWizard.tsx), [stations API](../src/lib/api/stations.ts) | Wizard discard tests |
| Activity log fields | Implemented | [StationDetail](../src/components/host/StationDetail.tsx), [schemas](../src/lib/api/schemas.ts) | Activity tests |
| Start-voting warning count | Implemented | [StationDetail](../src/components/host/StationDetail.tsx) | Unsent-count test |
| Public share link | Implemented | [public-station-url](../src/lib/host/public-station-url.ts) | Public URL test |
| Upload limit | Sign response wins | [ImageUploader](../src/components/host/ImageUploader.tsx) | Uploader tests |
| Restricted sign-in lock wait | Implemented | [RestrictedSignIn](../src/components/voter/RestrictedSignIn.tsx) | WaitMinutes tests |
| Public results flags | Implemented | [results page](../src/app/s/[publicId]/results/page.tsx) | API flag tests |
| Station-wide audit | Implemented | [StationAnalytics](../src/components/host/StationAnalytics.tsx) | Audit drawer tests |
| Abstain rows | Implemented | [AbstainLeaderboardRow](../src/components/ui/AbstainLeaderboardRow.tsx) | Public/host leaderboard tests |
| Password length | Implemented | [constants](../src/lib/shared/constants.ts), auth components | Password-limit tests |
| Unknown API keys | Implemented | [i18n](../src/lib/i18n.ts), `check:api-keys` | i18n and catalog checks |
| Payment integration | Disabled/deferred | [BillingPage](../src/components/host/BillingPage.tsx), [payment-required](../src/lib/billing/payment-required.ts) | Disabled-state/no-network test |
| PDF analytics export | Deferred | [StationAnalytics](../src/components/host/StationAnalytics.tsx) | CSV-only export test |
| Proxy convention | Migrated | [proxy](../src/proxy.ts) | Proxy tests and build |
| Shared proxy secret | Optional server-only | [server-env](../src/lib/server-env.ts), [server API](../src/lib/api/server.ts) | Secret/header/static-leak tests |
| Route bundle budgets | Implemented | [check-budgets](../scripts/check-budgets.mjs) | Route diagnostic check |
| Public Lighthouse config | Mock outside production | [public-station-config](../src/lib/api/public-station-config.ts) | Production-refusal tests |
| Cloudinary E2E mode | Mock/real switch | [e2e helpers](../e2e/helpers.ts) | E2E helper and live-run documentation |
| Vercel ignore build | Configured/documented | [vercel.json](../vercel.json), [Deployment](./DEPLOYMENT.md) | Project-settings manual confirmation |
