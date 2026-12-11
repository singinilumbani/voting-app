# Frontend V4 Delta Implementation Plan

Date: 2026-12-10

## Scope and status

This is a verification-only plan. It proposes frontend work and does not change application code. The authority was available and checked on branch `fix/ambiguity-fixes`.

## Inputs read

- Authority: [v4-delta.md](./v4-delta.md)
- Reference specification: [Project_Specification__Malawian_Digital_Vote_Hosting___Analytics_Platform.md](./Project_Specification__Malawian_Digital_Vote_Hosting___Analytics_Platform.md) (the owner file named `owner-spec-v4.md` was not present)
- V3 specification: [project-specification.md](../project-specification.md)
- API reference present in this workspace: [api.md](../reference/api.md)
- V3 screens: [screens.md](../screens.md)
- Ambiguity register: [Frontend_ambiguities.md](../Frontend_ambiguities.md)
- Frontend code: `src/app/`, `src/components/`, `src/lib/`, `src/mocks/`, `src/locales/en.json`, `e2e/`, and `package.json`
- Missing requested input: `docs/api-reference.md` does not exist; `docs/Frontend_ambiguities.md` and `docs/reference/api.md` document this ambiguity. `docs/spec-sync/owner-spec-v4.md` was also absent.

## Concrete plan by delta

### D1 Positioning and copy

- **Routes/screens:** `/`, `/host/*`, `/s/[publicId]/*`, auth and legal pages; metadata and public copy also affect route screens.
- **Components:** `LandingPage`, `AuthDialog`, `HostPages`, `StationWizard`, `StationDetail`, `StationDashboard`, `VoterShell`, `BallotExperience`, `BillingPage`, plus legal/placeholder copy consumers.
- **Hooks:** No new hook required.
- **API client functions:** No change to endpoints. Keep internal DTO mode values `CLOSED_VOTE` and `PUBLIC_POLL`.
- **Zod schemas:** [schemas.ts](../../src/lib/api/schemas.ts): retained mode enums do not change. Add/adjust display mapping only.
- **Translation keys:** Rename public labels and descriptions under `station.mode`, landing/footer copy, station terms and payment terminology. Add UNIMA/non-SRC society copy; English only.
- **Mocks:** No contract change; station names/copy and labels may remain mock data.
- **Tests:** Update landing, wizard, dashboard/detail, public route and i18n assertions.
- **Docs:** Update frontend docs and screen copy notes; leave v3 spec untouched.
- **Delete:** Church-centred, SRC-only and “Closed Vote/Public Poll” descriptions where used as user-facing labels.
- **Add:** Group/society terminology, UNIMA as example, labels Restricted (Mode A) and Open (Mode B), with a documented internal enum mapping.
- **Risk:** Medium: copy is distributed across components and tests; accidental change of enum values would create API mismatch.
- **Backend dependency:** No endpoint change.

### D2 Station status model

- **Routes/screens:** `/host/stations/[id]/*`, `/host/stations/new`, `/host`, `/s/[publicId]/*`, dashboard filters and detail timeline.
- **Components/hooks:** `StationDashboard`, `StationDetail`, `StationAnalytics`, `StationWizard`, `VoterStateScreen`, public route guards; `use-station-draft`/draft helpers; any status normalization.
- **API client:** `stationsApi` response handling; launch/start-voting/cancel functions in [stations.ts](../../src/lib/api/stations.ts).
- **Zod schemas:** `stationSchema.status` should become an enum or normalized enum: `DRAFT`, `OPEN`, `CLOSED`, `ARCHIVED`, `CANCELLED` (plus compatibility parsing only if needed during migration).
- **Translation keys:** Rename station status keys and phase copy under `status.station`, `station.detail.phase*`, `voter.states` and dashboard/detail.
- **Mocks:** [handlers.ts](../../src/mocks/handlers.ts): replace mock statuses and lifecycle transitions. Remove mock `REG_OPEN`, `REG_CLOSED`, `VOTE_OPEN`, `VOTE_CLOSED` behavior.
- **Tests:** Update status matrices in wizard, dashboard, detail, analytics, public voting and route-smoke tests.
- **Docs:** screens and implementation notes describing registration lifecycle.
- **Delete:** `REG_OPEN`, `REG_CLOSED`, `VOTE_OPEN`, `VOTE_CLOSED`, `SCHEDULED` as public status logic (scheduled may remain an API scheduling flag but not a status).
- **Add:** canonical `DRAFT` → `OPEN` → `CLOSED`; terminal `ARCHIVED`/`CANCELLED`; scheduled opens remain `DRAFT` until scheduler.
- **Risk:** High: status branches are spread across host and public flows.
- **Backend dependency:** Backend migration and all status response/mock transitions must match before frontend live validation.

### D3 Host-managed roster

- **Routes/screens:** `/host/stations/new` Restricted step 3; `/host/stations/[id]/voters` becomes a roster tab/panel; `/host/stations/[id]/edit` DRAFT resume.
- **Components:** Add reusable `RosterStep`, `RosterTable`, `RosterValidationTable`, `AddMemberDialog/Form`, `MemberActionsMenu`; repurpose station detail tab content.
- **Hooks:** Replace `usePhoneList` with `useRosterFile`/`useRosterValidation`; add lazy spreadsheet parsing hook.
- **API client:** Add roster list/import/add/update/delete/lock and response functions. Remove approval-oriented `votersApi` actions.
- **Zod schemas:** Add first/last/email, member, dispatch status, roster response, import JSON, and validation error schemas. Batch import max 500; enforce 2,500 UI default and 50,000 display ceiling only when documented.
- **Translation keys:** Remove phone/registration/approval keys; add roster, validation, duplicates, formula-neutralisation, lock, edit/delete/add-member, and 403 lock copy.
- **Mocks:** Replace `/voters` and approval handlers with roster CRUD/import/lock/dispatch data.
- **Tests:** Unit tests for email/name validation, duplicate detection, formula-neutralised values, 500-row batching, 2 MB limit, 2,500 limit, DRAFT-only edits and locked 403 UI.
- **Docs:** Wizard/screens, roster limits and V4 lifecycle.
- **Delete:** `use-phone-list`, `parsePhoneList`, `PhoneField`, approval queue, voter self-registration, voter cap/registration window concepts.
- **Add:** `.xlsx`, `.xls`, `.csv` browser parsing and validation table; manual Add Member; edit/delete; lock handling.
- **Risk:** High: spreadsheet data is untrusted, and validation must match backend exactly.
- **Backend dependency:** Required: roster endpoints, member DTO fields, JSON batch contract, 403 `errors.roster.locked`, 2,500 default and server revalidation.

### D4 Voting tokens and dispatch

- **Routes/screens:** Wizard step 4, restricted host station detail roster/dispatch panel.
- **Components:** Add `DispatchPanel`, invitation progress counts, resend action, confirmation dialog, unsent-member warning.
- **Hooks:** Add dispatch/query polling/in-flight state; no plaintext token storage or display.
- **API client:** Add dispatch-all and resend-member functions; remove reissue as approval reissue.
- **Zod schemas:** Add dispatch status, attempt count, queued/sent/failed counts, last error key and dispatch response DTOs.
- **Translation keys:** Add dispatch title/action, capacity notice, sent/queued/failed labels, resend, confirmation, warning and 403 lock copy.
- **Mocks:** Add dispatch-all/resend handlers and queued/sent/failed state transitions.
- **Tests:** Idempotent dispatch UI, resend, confirmation, zero unsent, partial queue, and open-before-sent warning.
- **Docs:** Email delivery/dispatch capacity and wizard step 4.
- **Delete:** On-screen token display, stored voter token utilities for Mode A, reissue approval action and share/copy actions.
- **Add:** Dispatch-only flow and resend-per-member; do not store plaintext tokens in browser storage.
- **Risk:** High: dispatch status and confirmation copy must not imply guaranteed delivery.
- **Backend dependency:** Required: dispatch endpoints, dispatch fields, keyed HMAC generation, queue, resend rotation and status counts.

### D5 Restricted voter sign-in

- **Routes/screens:** `/s/[publicId]/vote` becomes the sign-in and ballot entry screen for Restricted mode.
- **Components:** Replace registration-era entry UI with email + token fields and lockout feedback. Ballot screen remains after authorization.
- **Hooks:** Add sign-in validation/loading state; remove stored registration token hook for Mode A. Retain Mode B direct entry.
- **API client:** Rewrite `votingApi.enterBallot` body to `{ email, token }`; remove voter status and registration calls from Mode A.
- **Zod schemas:** Add email/token sign-in schema and generic unknown-email/wrong-token response handling.
- **Translation keys:** Replace name/phone/token registration copy with email/token sign-in copy and generic lockout keys.
- **Mocks:** Rewrite `/vote/enter`; add wrong attempt, 5-attempt lock, 10-attempt flag and already-voted responses.
- **Tests:** Email normalization, token format, identical unknown-email/wrong-token handling, waitMinutes lockout and single-use ballot.
- **Docs:** Voter journey and sign-in behavior.
- **Delete:** `VoterRegistrationForm`, status polling, registration receipt, voter phone entry and stored-token auto-entry in Mode A.
- **Add:** Email + token form, generic errors and lockout countdown.
- **Risk:** High: UI must not distinguish unknown email from wrong token.
- **Backend dependency:** Required: sign-in endpoint contract and lockout DTO/error params.

### D6 Removed Restricted features

- **Routes/screens:** Delete `/s/[publicId]/register`, `/s/[publicId]/status`; remove `voters` host tab and registration-related detail/settings actions.
- **Components:** Delete or isolate `VoterRegistrationForm`, `TokenDisplay`, `VoterStateScreen` for Restricted routes, `ApprovalQueue`, `PhoneField`, `MobileOnlyGate`, `MobileRequiredScreen`, privacy/device notice components.
- **Hooks/utilities:** Delete `use-phone-list`, phone normalizer/list parser, voter registration status hook, token storage utilities for Mode A, fingerprint hooks, mobile gate and device-id where only registration use remains.
- **API client:** Delete/stop exporting registration, status, approve/reject/bulk/revoke/reissue/block/export voters and registration-config/voter-cap actions.
- **Zod schemas:** Remove voter phone/status/action schemas; remove `mobileOnly` and Mode A `deviceFlag` fields.
- **Translation keys:** Remove registration/status/token/phone/approval/mobile/device and registration-window keys.
- **Mocks:** Delete registration/status/reissue/block/approval handlers and Mode A fingerprint payloads.
- **Tests:** Delete component/test files; remove route smoke and E2E journeys. Update remaining tests to assert absence or Mode B-only behavior.
- **Docs:** Remove build and ambiguity notes about registration/WhatsApp/mobile gate.
- **Delete:** The complete list appears in “Routes, screens, dialogs and components to remove” below.
- **Add:** No direct replacement beyond roster/sign-in/dispatch.
- **Risk:** High: deleting too early could break shared public layout or Mode B; keep device identifier only for Mode B.
- **Backend dependency:** Backend can remove tables/columns and reject old endpoints after frontend route and call removal.

### D7 Email dispatch infrastructure

- **Routes/screens:** Dispatch panel in step 4 and station roster/detail.
- **Components:** Add provider-neutral dispatch capacity and progress UI; no provider logos or secrets.
- **Hooks/API/Zod:** Add dispatcher status/listeners only if backend exposes on-demand status; otherwise poll existing dispatch-status endpoint.
- **Translation keys:** Add daily capacity text, queued/sent/failed and retry/failover copy.
- **Mocks:** Add queue and provider failover outcomes.
- **Tests:** Capacity text, failed/queued/sent counts, no secret/provider-key leakage.
- **Docs:** Record Brevo/Resend/Mailjet pool, about 600 emails/day, failover and free-tier limits.
- **Delete:** Any UI claim of SMS or guaranteed instant delivery.
- **Add:** Dispatch progress and available-capacity notice.
- **Risk:** Medium frontend, high backend: provider pool and queue behavior must be operational before live use.
- **Backend dependency:** Full required: dispatcher service, Cron Trigger, key pool, queue, provider adapters and host-account-email priority.

### D8 Cloudinary

- **Routes/screens:** Wizard step 2 candidates and step 1 optional group logo; host candidate/detail image surfaces and public ballot cards/results.
- **Components:** Replace generic `ImageUploader` internals with candidate preset and branding preset variants. Add logo preview and `named transformation` rendering.
- **Hooks:** Candidate compress/upload hook remains; add logo upload variant and staging metadata.
- **API client:** [stations.ts](../../src/lib/api/stations.ts) keeps versioned `POST /uploads/sign`; add/upload sign type/preset fields and logo save API only if backend contract requires it.
- **Zod schemas:** Replace simple signature schema with upload preset, public_id/asset_folder, apiKey/timestamp/signature/cloudName and logo/candidate public_id schemas.
- **Translation keys:** Add logo upload, two presets, 2 MB/15 MB guidance, compression, named image fallback/placeholder and purge warning copy.
- **Mocks:** Rewrite Cloudinary sign/upload handler for signed `candidate_photo_signed` and `host_branding_signed`, staging/public_id paths and named transformation URLs.
- **Tests:** 2 MB post-compression check, 15 MB original acceptance, jpg/png/webp, deterministic public_id fields, logo/candidate paths, placeholder and named URL handling.
- **Docs:** Cloudinary setup/manual console steps and frontend delivery behavior.
- **Delete:** Arbitrary folder upload, unsigned uploads, ad-hoc width transforms and old per-asset cleanup queue assumptions.
- **Add:** Dynamic folders, staging/promotion, two signed presets, named transformations `ballot_card_thumb` and `ballot_card_placeholder`, logo public_id and server-side promotion.
- **Risk:** High: browser/public_id/preset contract and Cloudinary console setup must align exactly.
- **Backend dependency:** Required: signing fields/presets, promotion, retention purge and public_id storage.

### D9 Retention

- **Routes/screens:** Billing/profile, signup notices, station result/export surfaces.
- **Components:** Update account notice and purge warning copy; no new UI workflow is required.
- **Hooks/API/Zod:** No new endpoint if backend exposes existing purgeAt/retention fields; validate only existing `purgeAt`/account DTO fields.
- **Translation keys:** Rename temporary-account notice to permanent deletion 3–5 days after election concludes. Add 48-hour warning and long-term/free purge copy.
- **Mocks:** Set retention/purge mock dates consistent with 4-day default.
- **Tests:** 3/4/5 day boundaries and 48-hour warning copy.
- **Docs:** Retention, purge and premium archiving.
- **Delete:** Hard-coded 7-day/7–14-day temporary retention copy and old pay-per-use retention copy.
- **Add:** 4-day default text, allowed 3–5-day range.
- **Risk:** Medium: copy changes can be inconsistent across signup/profile/billing/docs.
- **Backend dependency:** Backend purge schedule and temporary-account deletion required.

### D10 Wizard replacement

- **Routes/screens:** `/host/stations/new` and `/host/stations/[id]/edit`.
- **Components:** Rewrite `StationWizard` to exactly 4 steps: 1 group details/categories, 2 candidates, 3 Restricted roster, 4 dispatch/voting window.
- **Hooks:** Reuse station draft; add roster and dispatch state and parsing hook.
- **API client:** Keep draft creation at first step. Remove registration-config and voter-cap calls; add roster, dispatch and `OPEN`/voting-window calls.
- **Zod schemas:** Replace wizard registration/basic schemas with group/logo, categories/candidates, roster and dispatch/voting-window schemas.
- **Translation keys:** Rename/reorder `station.steps`; remove registration/voter cap keys; add roster/dispatch/lock/group/logo keys.
- **Mocks:** Rewire create/launch/start-voting and add roster/dispatch handlers.
- **Tests:** Four-step navigation, Restricted and Open step skipping, draft resume, minimum category/candidate checks and dispatch confirmation.
- **Docs:** Replace Step 0-4 documentation with Step 1-4.
- **Delete:** Step 0 “basics”; separate registration step and registration duration/voter cap UI; mobile-only toggle.
- **Add:** Group details/categories, logo, roster step, dispatch panel and roster lock/voting window.
- **Risk:** High: navigation/back/dirty/draft behavior is stateful.
- **Backend dependency:** Required: endpoints for roster, dispatch and opening; existing DRAFT-first behavior stays.

### D11 Analytics

- **Routes/screens:** `/host/stations/[id]/analytics`, station dashboard/detail overview.
- **Components:** Update `StationAnalytics`, `StationDetail` quick stats and `StationDashboard`; add sent/queued/failed invitation counts.
- **Hooks:** Analytics polling remains.
- **API client:** Keep snapshot/audit/CSV functions; extend snapshot schema for `rosterSize`, invitation counts and perhaps turnout denominator.
- **Zod schemas:** Change Mode A turnout denominator from approved voters to roster size; keep null for Mode B? Mode B remains ballots counter.
- **Translation keys:** Replace registered/approved/pending labels with roster/invitation/sent/queued/failed; keep ballot, leaderboard, tie and CSV labels.
- **Mocks:** Rewrite analytics snapshots and pending counts.
- **Tests:** Restricted turnout, roster-size zero guard, Mode B ballots-only counter and invitation totals.
- **Docs:** Analytics metrics.
- **Delete:** Approved-voter turnout and registration-approval counts.
- **Add:** Ballots ÷ roster size and invitation progress.
- **Risk:** Medium: division, zero roster and Mode B/Mode A states.
- **Backend dependency:** Required: snapshot roster/invitation fields.

### D12 Payments

- **Routes/screens:** `/host/billing`, `/host/profile`, payment gate dialogs.
- **Components:** `BillingPage`, `PaymentGateDialog`, plan/payment copy components.
- **Hooks/API/Zod:** No integration now; only rename copy and provider references; retain deferred state.
- **Translation keys:** Replace PayChangu user-facing names with OneKhusa only where v4 wording applies; leave integration disabled.
- **Mocks:** No successful integration mock; keep beta-disabled or deferred state.
- **Tests:** Assertions only, no checkout.
- **Docs:** Replace current payment names in UI-facing docs; mark OneKhusa unverified.
- **Delete:** No UI payment flow can be enabled; remove/avoid concrete PayChangu claims.
- **Add:** OneKhusa wording only, no integration.
- **Risk:** Low frontend copy, high claim risk.
- **Backend dependency:** Separate integration pack required; no code in this sync.

### D13 Spreadsheet handling

- **Routes/screens:** Wizard restricted roster step and host roster tab.
- **Components:** `RosterFileInput`, live validation table, invalid-row red Ochre state.
- **Hooks:** Add lazy `useSpreadsheetRoster`/`parseRosterFile`; delete `usePhoneList`.
- **API client:** Add JSON-row import and optional raw CSV small-file function.
- **Zod schemas:** Strict spreadsheet row and validation-table DTO schemas; send JSON rows up to 500 per batch.
- **Translation keys:** Add file type, 2 MB limit, parser error, invalid row, duplicate, formula-neutralisation and batch progress copy.
- **Mocks:** Add `.xlsx/.xls/.csv` mock parser fixtures and import endpoints.
- **Tests:** Both formats and CSV, 2 MB boundary, malformed workbook, formula values, duplicate file/existing member, 500-row batching and parser failure.
- **Docs:** Roster import instructions.
- **Delete:** Delimited phone-list parser and spreadsheet phone damage handling.
- **Add:** Lazy-loaded spreadsheet parsing and live row validation.
- **Risk:** High: library bundle, browser compatibility and safe formula handling.
- **Backend dependency:** Required: JSON row and raw CSV endpoints, server revalidation.
- **Dependency decision:** Add a spreadsheet dependency only after owner approval. Recommended: `exceljs`, because `xlsx` has known unfixed npm advisories and D13 explicitly prefers ExcelJS or the official SheetJS distribution after advisories are checked. Lazy-load only on the roster step/tab. Do not install now.

## Routes, screens, dialogs and components to remove

### Routes

- `/s/[publicId]/register`
- `/s/[publicId]/status`
- `/host/stations/[id]/voters` approval/queue semantics (the URL may remain only if reused as the roster tab)

### Screens and dialogs

- Closed Vote voter self-registration screen
- Registration-status/pending/approved/rejected/revoked screen
- On-screen voter token display and copy/share receipt
- Host approval queue: approve, reject, bulk, revoke, reissue, block-number actions
- Registration window, estimated voter count and extension/cap dialogs
- Close-registration/reopen-registration flows
- Mobile-only gate screen and station mobile-only setting/toggle
- Mode A status, device/privacy, WhatsApp and phone utilities

### Components/files

- `VoterRegistrationForm.tsx` and test
- `TokenDisplay.tsx` and test
- `VoterStateScreen.tsx` where only registration/status uses it
- `ApprovalQueue.tsx` and test
- `PhoneField.tsx`
- `MobileOnlyGate.tsx`, `MobileOnlyGate.test.tsx`, `MobileRequiredScreen.tsx`
- `use-phone-list.ts` and test
- `phone-normalizer.ts`, `voter-token.ts`, `voter-entry.ts` for registration/status behavior
- `use-fingerprint.ts` and fingerprint test if no remaining Mode B use
- `use-device-id.ts` only from Mode A; keep for Mode B
- Mobile gate utility and tests

### Route imports/usages to remove

- `app/s/[publicId]/register/page.tsx`
- `app/s/[publicId]/status/page.tsx` and test
- Public layout MobileOnlyGate wrapper
- Wizard mobile-only toggle and station detail mobile-only settings
- Station detail `voters` tab behavior for approval
- Public vote stored-token auto-entry for Mode A

## Routes, screens, dialogs and components to add

### Roster

- Wizard step 3: `RosterStep`
- Restricted station detail tab: `RosterTab`
- `RosterUploadPanel`
- `RosterValidationTable`
- `InvalidRosterRow`/red Ochre error row
- `AddMemberDialog` / `EditMemberDialog`
- `RosterMemberActions`
- `RosterLockBanner`

### Dispatch

- Wizard step 4: `DispatchPanel`
- Dispatch summary card
- Sent/queued/failed counts
- “Dispatch Voting Invitations” confirmation dialog
- Per-member `Resend` action
- Unsent-member warning on opening voting
- Daily email capacity notice

### Sign-in

- Mode A email and token fields on `/s/[publicId]/vote`
- Lockout/waitMinutes feedback
- Generic unknown-email/wrong-token error

### Branding/images

- Group logo upload control on wizard step 1
- Candidate and host branding signed-upload variants
- Named-transformation image URL helper for `ballot_card_thumb`
- Placeholder image URL helper for `ballot_card_placeholder`
- Public_id-aware Next image delivery

## i18n key changes

All text remains in [en.json](../../src/locales/en.json); no English literals in components.

### Remove

- `station.mode.publicDescription` only if its content is replaced; keep key only as Open copy if renamed.
- `station.mode.closed`, `station.mode.closedDescription` and replace with Restricted/Open labels.
- `station.mobileOnly`
- `station.voterCount`
- `station.registrationDuration`
- `station.largeVoterListNotice`
- `station.steps.basics`, `station.steps.positions`, `station.steps.nominees`, `station.steps.registration`, `station.steps.voting` (replace with exact Step 1–4 labels)
- `station.detail.tabs.voters` if URL remains for roster only; otherwise rename to `roster`
- `station.detail.registered`, `station.detail.approved`, `station.detail.pending`, `station.detail.voterCap`
- `station.approval.*`
- `voter.registration.*`
- `voter.status.*`
- `voter.token.*`
- `voter.states.registrationClosedTitle/Description/registrationFullTitle/Description`
- `voter.vote.phoneOptional`
- `voter.devicePrivacyNotice`
- `voter.signalsReady`
- `voter.mobileRequired.*`
- `dev.fields.toggle/toggleHelp`
- Any phone, WhatsApp, registration, reissue, block, revoke and estimated-voter count keys discovered elsewhere.

### Rename

- `station.name` → group name concept
- `station.categoryName` / “Add position” → category and add category wording
- `station.mode.closed` → `station.mode.restricted`
- `station.mode.public` → `station.mode.open`
- `station.detail.tabs.voters` → `station.detail.tabs.roster`
- `station.detail.registeredCount/approvedCount/pendingCount` → roster and invitation metrics
- `voter.ballot.title` “Public Poll ballot” → only Mode B/Open copy
- `voter.vote.entryTitle/token/phoneOptional/enter` → email-and-token sign-in copy for Mode A
- `station.temporaryPurgeWarning` → 3–5-day post-election temporary-account notice

### Add

- Group details, UNIMA/non-SRC positioning and society copy
- Restricted/Open labels and descriptions
- Roster upload/file/size/batch/duplicate/formula/name/email validation keys
- Add/edit/delete member keys
- Roster lock `errors.roster.locked`
- Dispatch action, capacity, sent/queued/failed, resend, confirmation and unsent warning keys
- Email and token sign-in labels
- Generic unknown-email/wrong-token error and 15-minute `params.waitMinutes`
- Locked/flagged-member host copy
- Invitation/roster turnout and invitation progress keys
- Logo upload/key/size/preset/placeholder keys
- 48-hour purge warning and 4-day retention copy
- OneKhusa wording only; no unverified claim keys requiring integration
- Named transform/image fallback keys if user-facing

## MSW handlers to rewrite

The current mock file is concentrated in [handlers.ts](../../src/mocks/handlers.ts).

- Replace station status seed and transitions (`lines 176-181, 300-307, 663, 691, 759, 782, 827-828`) with `DRAFT/OPEN/CLOSED/ARCHIVED/CANCELLED`.
- Replace host station create/update mock fields (`lines 189-197`) to remove `mobileOnly` and add logo/retention/roster-dispatch fields.
- Rewrite `/host/stations/:stationId/voters` list and all approve/reject/bulk/revoke/reissue/block handlers around `handlers.ts:234-488` as roster list/add/edit/delete/import/lock.
- Rewrite launch/start-voting handlers (`handlers.ts:652-769`) to require roster size for Restricted Mode A and return unsent dispatch warning.
- Rewrite Cloudinary upload mock (`handlers.ts:794`) for signed presets and staging/committed public_id expectations.
- Rewrite public station mock (`handlers.ts:800-839`) to remove `mobileOnly` and add roster-independent public fields.
- Delete `/public/stations/:publicId/register` and `/status` handlers (`handlers.ts:841-879`).
- Rewrite `/vote/enter` (`handlers.ts:882-898`) to accept email+token and return unchanged generic lockout/already-voted errors.
- Keep submit/results handlers but remove Mode A stored/phone/fingerprint behavior.
- Add roster import, add/edit/delete, dispatch-all, resend and dispatch-progress handlers.
- Add MSW fixture values for 2,500 roster maximum, 500 batch and 2 MB file validation.

## Evidence and affected code

- Status and mode logic: [StationDetail.tsx](../../src/components/host/StationDetail.tsx):77-83, 148-155, 192-192, 250-257, 1094-1140; [StationDashboard.tsx](../../src/components/host/StationDashboard.tsx):37-41, 114-147; [voter-entry.ts](../../src/lib/voter/voter-entry.ts):11-18.
- Wizard: [StationWizard.tsx](../../src/components/host/StationWizard.tsx):650-713, 840-880, 921-923, 1153-1265.
- Roster/approval: [ApprovalQueue.tsx](../../src/components/host/ApprovalQueue.tsx):75-88, 134-185, 560; [voters.ts](../../src/lib/api/voters.ts):1-115.
- Phone utilities: [use-phone-list.ts](../../src/lib/host/use-phone-list.ts):1-11; [phone-normalizer.ts](../../src/lib/shared/phone-normalizer.ts):1-104.
- Registration/status/token routes: [register/page.tsx](../../src/app/s/[publicId]/register/page.tsx):21-30; [status/page.tsx](../../src/app/s/[publicId]/status/page.tsx); [TokenDisplay.tsx](../../src/components/voter/TokenDisplay.tsx):43-56.
- Voter entry: [voting.ts](../../src/lib/api/voting.ts):20-82; [vote/page.tsx](../../src/app/s/[publicId]/vote/page.tsx):86-147.
- Mobile/fingerprint: [MobileOnlyGate.tsx](../../src/components/voter/MobileOnlyGate.tsx):14-30; [layout.tsx](../../src/app/s/[publicId]/layout.tsx):16-42; [use-fingerprint.ts](../../src/lib/voter/use-fingerprint.ts):7-31.
- Cloudinary: [ImageUploader.tsx](../../src/components/host/ImageUploader.tsx):12-123; [cloudinary-image.ts](../../src/lib/cloudinary-image.ts):1-15.
- Analytics: [StationAnalytics.tsx](../../src/components/host/StationAnalytics.tsx):124-176, 461-486; [analytics.ts](../../src/lib/api/analytics.ts):1-31.
- Schemas: [schemas.ts](../../src/lib/api/schemas.ts):46-52, 79-118, 140-178; [stations.ts](../../src/lib/api/stations.ts):20-50, 155-212.
- Translations: [en.json](../../src/locales/en.json):140-171, 214-246, 293-297, 720-884.
- Route inventory: [screens.md](../screens.md):5-31.
- Dependency manifest: [package.json](../../package.json):36-56.

## Dependency recommendation: spreadsheet library

- The frontend currently has no spreadsheet parser. D13 needs one.
- Recommended package: `exceljs`.
- Reason: D13 explicitly warns against `xlsx` due to known unfixed npm advisories and directs preference to `exceljs` or an official SheetJS distribution after advisory review.
- Integration: lazy dynamic import only in the roster step/roster tab. Do not add to initial or public bundles.
- This is prohibited without asking under the project dependency rule and is not one of the currently allowed dependencies. Do not install in this task.

## Open questions (defaults from delta section 5)

1. Is destructive migration acceptable because no database holds real data? **Default/confirmed: yes.**
2. Should the roster limit default to 2,500 per station? **Default/confirmed: yes; design ceiling 50,000.**
3. Should the allow-abstain option remain? **Default/confirmed: yes.**
4. Should the mobile-only gate be removed completely? **Default/confirmed: yes.**
5. Should internal mode enums remain `CLOSED_VOTE` and `PUBLIC_POLL`? **Default/confirmed: yes.**
6. Should retention default to 4 days after election conclusion? **Default/confirmed: yes.**
7. Should host members be editable/deletable before voting opens, including after invitations were sent? **Default/confirmed: yes; email changes get fresh tokens on resend.**
8. Should the email pool use Brevo, Resend and Mailjet? **Default/confirmed: yes.**
9. Should production remain on Cloudflare Workers? **Default/confirmed: yes.**
10. Should Cloudinary root remain `voting-app` with `{env}/...` prefixes? **Default/confirmed: yes.**

## Tests and documentation affected

- Unit/component: `src/components/**/*test.tsx`, `src/lib/**/*test.ts`, `src/lib/**/*test.tsx`, `src/middleware.test.ts`, `performance-budgets.test.ts`.
- E2E: `e2e/route-smoke.spec.ts`, `e2e/journeys.spec.ts`, `src/components/route-smoke.test.tsx`.
- i18n/performance: i18n, route budget, budget/token scripts and tests.
- Docs: screens, API reference, ambiguity register, implementation log, and this plan. V3 spec remains unchanged because v4 explicitly leaves v3 unchanged except the delta.

## What I must do manually

1. Create/copy `docs/spec-sync/owner-spec-v4.md` into this frontend workspace if the reference is required.
2. Decide whether `docs/reference/api.md` or a new `docs/api-reference.md` is canonical; do not duplicate contracts.
3. Approve `exceljs` before a dependency change; run `pnpm add exceljs` only afterward.
4. Confirm backend endpoints and schemas for roster, dispatch, sign-in, lockout and invitation analytics.
5. Supply/provision Cloudinary: Dynamic Folder Mode, presets, named transformations, Strict Transformations, backup setting and secrets.
6. Confirm OneKhusa research and approved wording in a separate integration pack.
7. Run backend migrations and live tests, then rerun frontend mocks, unit tests and E2E journeys.
8. Verify the real public URL, email links, Cloudinary uploads and 403 roster lock behavior.

## Changes needed outside frontend

- Backend implementation of D2–D12 contract and migration changes: status, roster, dispatch, sign-in, email queue/providers, Cloudinary promotion/purge, retention and analytics.
- Backend API reference and contract test vectors.
- Cloudinary owner-console setup and credentials.
- OneKhusa research/integration pack.
- New migration drops/renames for registration, voters, phones, approval/device/mobile data and adds roster/dispatch fields.
- Deployment/Worker Cron and secrets configuration.

