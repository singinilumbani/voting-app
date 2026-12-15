# Specification discrepancies

This file lists places where the v3 specification copy differs from implemented v4 behavior.
It does not edit `docs/project-specification.md`. Each discrepancy states the final behavior that will be implemented.

| Copy discrepancy | Implemented/final behavior |
| --- | --- |
| Copy defines Public Poll and Closed Vote, with voter registration and host approval. | Implemented behavior uses Restricted (Mode A) and Open (Mode B); Closed Vote becomes Restricted and voter onboarding uses a host-managed roster, while Open uses the public link. |
| Copy defines legacy status values `REG_OPEN`, `REG_CLOSED`, `VOTE_OPEN`, and `VOTE_CLOSED`. | Implemented behavior uses only `DRAFT`, `OPEN`, `CLOSED`, `ARCHIVED`, and `CANCELLED`. |
| Copy defines registration windows, Estimated Voter Count, approval queues and registration reopen/close actions. | These features are removed; Restricted stations use roster import/manual add, dispatch and a locked roster after DRAFT. |
| Copy defines voter phone fields and WhatsApp links. | Phone fields, phone normalization, WhatsApp links and phone-list utilities are removed. |
| Copy describes an on-screen token at registration. | Restricted voter tokens are generated at dispatch/resend and delivered by invitation email. |
| Copy describes a DRAFT station wizard that creates the station later or through Step 0 basics. | The server DRAFT station is created when the first wizard step is saved. |
| Copy describes candidates and categories in a registration-oriented wizard. | The wizard is group details/categories, candidates, Restricted roster, then dispatch/voting window. Open stations skip roster and dispatch steps. |
| Copy describes legacy candidate/nominee URLs or image fields. | Candidate and logo state store Cloudinary `public_id` values only; delivery uses named transformations. |
| Copy describes one candidate image folder or one upload folder. | D8 uses staging/election public-ID prefixes and `candidate_photo_signed`/`host_branding_signed` presets. |
| Copy describes `VoterRow`, `ApprovalQueue`, `BulkActionBar`, `DeviceFlagChip`, or mobile gate components. | These components and routes are removed. |
| Copy describes a station-wide audit as voter check-in or approval activity. | The audit drawer is station-wide check-in activity and contains only timestamps/check-in counts. |
| Copy describes analytics based on approved voters. | Restricted turnout is ballots divided by roster size. |
| Copy describes public tie badges derived by the frontend. | Public and host leaderboards use API `isLeader` and `isTie` flags. |
| Copy describes PDF analytics export. | Only CSV export is implemented; PDF export remains deferred. |
| Copy defines an old 7-day or 7–14-day retention lifecycle. | Temporary accounts and associated data are retained for 3–5 days; the 48-hour warning remains. |
| Copy names PayChangu. | OneKhusa is the named gateway in v4 notes, but integration is deferred and no OneKhusa contract is invented. |
| Copy says provider badges use React Icons. | Provider badges remain text-only until the approved integration dependency is enabled. |
| Copy says icons are React Icons/Material Icons. | The frontend uses Material Symbols for system UI; brand icons are deferred. |
| Copy says the frontend uses Tailwind utilities as the primary implementation. | The frontend uses reusable M3 components and existing theme/tokens rather than copy-pasted Tailwind layouts. |
| Copy defines phone and WhatsApp utilities in shared code. | The frontend shared module contains token, crypto, password and roster modules only; no phone module remains. |
| Copy says shared TypeScript DTOs live in a monorepo/workspace. | The apps remain separate; API contracts and shared utilities are copied/refreshed from backend documents. |
| Copy says server-side spreadsheet parsing is acceptable. | The frontend parses CSV/XLSX in the browser and posts JSON batches of at most 500 for backend validation. |
| Copy says roster data is validated only by UI assumptions. | Roster validation is shared with backend vectors and backend validation is repeated. |
| Copy says cast votes may carry voter/session linkage. | Cast votes contain no voter reference and no timestamp. |
| Copy says tokens are derived with salted SHA-256 or Argon2. | Tokens use keyed HMAC-SHA256, suitable for Workers CPU limits. |
| Copy says `crypto.randomBytes` is available. | Shared utilities use Web Crypto and `crypto.getRandomValues`. |
| Copy says `/api/media/sign-upload` can be used. | The frontend uses `POST /api/v1/host/stations/:stationId/uploads/sign`. |
| Copy says server output can use Prisma `createMany`. | The backend contract remains independent; the frontend sends Drizzle-compatible JSON batches. |
| Copy describes a production Node compute instance. | The frontend remains compatible with a Cloudflare Workers backend until the owner decides otherwise. |
| Copy says the mobile-only gate is configurable. | The mobile-only gate and setting are removed completely. |
