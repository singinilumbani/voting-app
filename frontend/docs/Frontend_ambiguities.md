# Ambiguities and open questions

Date: 2026-12-13

This register records the frontend ambiguity-resolution state. Status values are
limited to: `Resolved`, `Resolved with default (owner may change)`, `Needs owner action`,
and `Deferred`.

## Product scope and roadmap

| Item | Source | Status | Resolution |
| --- | --- | --- | --- |
| Official production release, paid hosting and production database remain deferred until funding. | [Project specification](./project-specification.md), [F12](./implementation-log/F12-remaining-screens.md) | Deferred | Keep beta/free-plan assumptions until production is funded and approved. |
| Chichewa and Tumbuka localization is deferred; English is the active UI language. | [Project specification](./project-specification.md) | Deferred | Keep all UI text in `src/locales/en.json`; do not expose locale switching. |
| SMS voter-token delivery is deferred because of carrier costs. | [Project specification](./project-specification.md) | Deferred | Send tokens through the host dispatch email flow; do not add SMS. |
| Customization themes are deferred. | [Project specification](./project-specification.md) | Deferred | Use the existing color tokens and Commissioner font only. |
| Automatic matching against an uploaded member list is deferred. | [Project specification](./project-specification.md), D3/D6 | Resolved | Host-managed roster import and validation replace registration matching and approval. |
| Stronger SMS voter verification is deferred. | [Project specification](./project-specification.md), D5/D6 | Resolved | Restricted sign-in uses registered email plus a one-use token. |
| The 2,500 roster ceiling has not been load tested. | [Project specification](./project-specification.md) | Needs owner action | Run the deployed load test before promising 2,500-member capacity to hosts. |
| Mobile number validation assumes 9 digits starting with 8 or 9. | [Project specification](./project-specification.md), D3/D6 | Resolved | Phone numbers and phone utilities are removed from the v4 frontend. |

## API contracts and backend parity

| Item | Source | Status | Resolution |
| --- | --- | --- | --- |
| The API reference location was ambiguous. | FIX-F1, [F2](./implementation-log/F2-infrastructure.md) | Resolved | `docs/api-reference.md` is canonical; the retired v3 copy was removed. |
| The backend shared utility snapshot was unavailable. | FIX-F2, [shared-sync](./shared-sync.md) | Needs owner action | Copy `backend/src/shared` into `docs/reference/backend-shared`; backend copy wins. |
| International phone number and WhatsApp delimiter ambiguities. | D3/D6/D13 | Resolved | Phone parsing, WhatsApp links and phone vectors are removed. |
| The host payment-required field/key was unknown. | FIX-F3 | Resolved with default (owner may change) | `src/lib/billing/payment-required.ts` currently uses `host.plan === "PAYMENT_REQUIRED"` until the DTO defines a dedicated field. |
| A delete-draft endpoint was ambiguous. | FIX-F4, [API reference](./api-reference.md) | Resolved | Discard calls DRAFT-only `DELETE /api/v1/host/stations/:stationId`, then clears browser progress. |
| Candidate upload size limits were not known. | D8, FIX-F4 | Resolved | Upload compression uses `constraints.maxBytes` from the sign response; the 2 MB fallback remains only as a default. |
| Bulk rejection and approval action contracts were ambiguous. | D6 | Resolved | Bulk rejection, approval, reissue, revoke and block features were removed. |
| Zero approved voters could require station reopening. | D3/D4/D6 | Resolved | Roster size and dispatch/status govern opening; there is no registration reopen flow. |
| `ActivityDto` fields and event types were unclear. | FIX-F4, [API reference](./api-reference.md) | Resolved | Activity entries use `id`, `pollingStationId`, `actorUserId`, `eventType`, and `createdAt`; only backend-written events are labeled. |
| Public tie metadata was missing. | FIX-F5 | Resolved | Public results use API `isLeader` and `isTie` flags; frontend tie derivation was removed. |
| Locked-token wait parameter names were unclear. | FIX-F5 | Resolved | Restricted sign-in reads only `params.waitMinutes`. |
| Station status keys were incomplete. | D2, SYNC-F1 | Resolved | Code and UI use `DRAFT`, `OPEN`, `CLOSED`, `ARCHIVED`, and `CANCELLED`. |
| The public audit endpoint scope was unclear. | D11, FIX-F4/F5 | Resolved | The audit drawer is station-wide check-in activity and contains no candidate or ballot data. |
| PDF analytics export lacked a backend contract. | FIX-F3/F7 | Deferred | Analytics export is CSV-only; PDF remains deferred. |
| Express versus Workers-native backend framework was unresolved. | [Project specification](./project-specification.md) | Resolved with default (owner may change) | The backend remains on the Workers deployment model; frontend behavior is unaffected. |
| Host password hashing policy was unclear. | FIX-F5 | Resolved | Frontend password limits use the shared minimum 12 and maximum 128 policy. |
| The host email provider was unselected. | D7 | Needs owner action | Configure and verify a backend email provider pool before live dispatch. |

## Registration and voting lifecycle

| Item | Source | Status | Resolution |
| --- | --- | --- | --- |
| Registration close or advance-to-voting endpoint ambiguity. | D4/D10, FIX-F4 | Resolved | Roster dispatch and `POST /start-voting` govern opening; no registration close endpoint remains. |
| Rejected registration retries and token replacement behavior. | D5/D6 | Resolved | Registration/rejection/reissue flows were removed; dispatch and resend rotate Restricted tokens. |
| Unknown API status keys in registration/voting. | D2/D5/D6, FIX-F5 | Resolved | Legacy registration status keys are removed; unknown runtime keys use `errors.unknown` in production. |
| The final registration and ballot submission state was unfinished historically. | SYNC-F4 | Resolved | Restricted sign-in and ballot submission are implemented and tested. |
| Public results tie semantics differed from host analytics. | FIX-F5 | Resolved | Public results and host analytics use API flags/aggregates rather than frontend-derived ties. |

## Payments

| Item | Source | Status | Resolution |
| --- | --- | --- | --- |
| OneKhusa checkout, status and receipt endpoints were not approved. | D12, FIX-F3 | Deferred | Frontend remains gateway-neutral and disabled; no payment API is called. |
| Payment state transitions and host-plan metadata were unknown. | FIX-F3 | Resolved with default (owner may change) | `host.plan` remains the isolated `PAYMENT_REQUIRED` assumption until a DTO field exists. |
| OneKhusa/PayChangu provider logos were not available. | FIX-F3 | Deferred | Provider badges remain text-only; logo files and React Icons come with the integration pack. |

## E2E and infrastructure

| Item | Source | Status | Resolution |
| --- | --- | --- | --- |
| Playwright host sign-up depends on email verification configuration. | FIX-F7, SYNC-F5 | Needs owner action | Set `ENABLE_EMAIL_VERIFICATION=false` on live E2E backend targets. |
| Cloudinary signing and test credentials must match. | FIX-F7, SYNC-F2 | Resolved with default (owner may change) | E2E defaults to mock sign/upload; real mode requires live Cloudinary variables and can be selected by environment. |
| Live proxy and `Set-Cookie` passthrough are unverified. | F15, FIX-F6 | Needs owner action | Deploy the frontend/Worker and verify login/logout cookies and shared-secret forwarding. |
| Beta Worker URL and custom domain are not provisioned. | FIX-F6, [Deployment](./DEPLOYMENT.md) | Needs owner action | Supply beta origins, DNS, CORS and cookie-domain values. |
| Vercel Hobby/team/build limits can change. | FIX-F7 | Needs owner action | Recheck current plan, commercial-use, concurrency and bandwidth limits before launch. |
| Route bundle budget measurement was unreliable with shared chunks. | FIX-F7 | Resolved | Next 16 route diagnostics now provide blocking gzip first-load measurements. |
| Public Lighthouse needed a server-side public station config. | FIX-F7 | Resolved with default (owner may change) | `MOCK_PUBLIC_CONFIG=1` supplies a Lighthouse-only mock outside production; production reruns need live config. |
| `src/middleware.ts` migration was open. | FIX-F6 | Resolved | `src/proxy.ts` now preserves host guards and injects API proxy secret when configured. |

## Environment and deployment

| Item | Source | Status | Resolution |
| --- | --- | --- | --- |
| Beta frontend origin, Worker origin and Cloudinary cloud name are placeholders. | [Deployment](./DEPLOYMENT.md) | Needs owner action | Replace placeholders in Vercel environment variables. |
| `NEXT_PUBLIC_APP_URL` and `API_PROXY_TARGET` must match DNS/CORS/cookies. | FIX-F4/F15 | Needs owner action | Configure and verify matching beta origins. |
| Vercel ignore-build behavior is not confirmed in project settings. | FIX-F7 | Needs owner action | Confirm `ignoreCommand` in the Vercel project settings. |
