# SYNC-F1 Copy and Removals

Date: 2026-12-11

## Goal

Implement the frontend portions of D1, D2 and D6:

- Update positioning copy and Restricted/Open mode labels.
- Update Temporary and Long-Term account notices for 3–5-day retention.
- Replace legacy registration/voting status values with `DRAFT`, `OPEN`, `CLOSED`, `ARCHIVED` and `CANCELLED`.
- Remove voter registration, status, token-display, approval, phone, mobile-gate and Estimated Voter Count surfaces.
- Retain Open (Mode B) device identifier and lazy fingerprint behavior.

## Files created

- `docs/implementation-log/SYNC-F1-copy-and-removals.md`

## Files changed

- `docs/screens.md`
- `e2e/helpers.ts`
- `e2e/journeys.spec.ts`
- `src/locales/en.json`
- `src/app/s/[publicId]/layout.tsx`
- `src/app/s/[publicId]/page.tsx`
- `src/app/s/[publicId]/results/page.tsx`
- `src/app/s/[publicId]/success/page.test.tsx`
- `src/app/s/[publicId]/vote/page.tsx`
- `src/components/auth/LandingPage.tsx`
- `src/components/auth/auth.test.tsx`
- `src/components/host/StationAnalytics.tsx`
- `src/components/host/StationAnalytics.test.tsx`
- `src/components/host/StationDashboard.tsx`
- `src/components/host/StationDashboard.test.tsx`
- `src/components/host/StationDetail.tsx`
- `src/components/host/StationDetail.test.tsx`
- `src/components/host/StationWizard.tsx`
- `src/components/host/StationWizard.test.tsx`
- `src/components/host/profile.test.tsx`
- `src/components/route-smoke.test.tsx`
- `src/components/ui/ComponentShowcase.tsx`
- `src/components/ui/shared-fields.test.tsx`
- `src/components/voter/BallotExperience.test.tsx`
- `src/lib/api/index.ts`
- `src/lib/api/schemas.ts`
- `src/lib/api/stations.ts`
- `src/lib/api/voting.ts`
- `src/lib/host/station-draft.ts`
- `src/lib/host/station-draft.test.ts`
- `src/lib/host/station-validation.ts`
- `src/lib/host/station-validation.test.ts`
- `src/lib/shared.test.ts`
- `src/lib/shared/index.ts`
- `src/lib/voter/voter-entry.ts`
- `src/lib/voter/voter-entry.test.ts`
- `src/mocks/handlers.ts`
- `src/performance-budgets.test.ts`

## Files deleted

- `docs/test-vectors/phone-normalizer.json`
- `src/app/s/[publicId]/register/page.tsx`
- `src/app/s/[publicId]/status/page.tsx`
- `src/app/s/[publicId]/status/page.test.tsx`
- `src/components/host/ApprovalQueue.tsx`
- `src/components/host/ApprovalQueue.test.tsx`
- `src/components/ui/PhoneField.tsx`
- `src/components/voter/MobileOnlyGate.tsx`
- `src/components/voter/MobileOnlyGate.test.tsx`
- `src/components/voter/MobileRequiredScreen.tsx`
- `src/components/voter/TokenDisplay.tsx`
- `src/components/voter/TokenDisplay.test.tsx`
- `src/components/voter/VoterRegistrationForm.tsx`
- `src/components/voter/VoterRegistrationForm.test.tsx`
- `src/components/voter/VoterStateScreen.tsx`
- `src/lib/api/voters.ts`
- `src/lib/host/use-phone-list.ts`
- `src/lib/host/use-phone-list.test.tsx`
- `src/lib/shared/phone-normalizer.ts`
- `src/lib/voter/mobile-gate.ts`
- `src/lib/voter/mobile-gate.test.ts`
- `src/lib/voter/voter-token.ts`
- `src/lib/voter/voter-token.test.ts`

## Decisions and deviations

- Internal mode enums remain `CLOSED_VOTE` and `PUBLIC_POLL`; user-facing labels are Restricted (Mode A) and Open (Mode B).
- Legacy status values are no longer parsed or rendered by updated frontend surfaces.
- Open (Mode B) keeps `useDeviceId` and `useFingerprint`; registration-only fingerprint and device-gate behavior was removed.
- The `/s/[publicId]/vote` route now displays a temporary Restricted sign-in stub. This is reserved for the later SF2/SF4 sign-in and dispatch implementation.
- The wizard retains a temporary Restricted roster step stub. Roster upload, manual entry and dispatch are reserved for later sync prompts.
- Registration configuration, voter cap, registration extension and Estimated Voter Count controls were removed rather than replaced.
- The mobile-only setting was removed from the wizard and station settings.

## Temporary stubs for later prompts

- `station.rosterPending` in the wizard: replace with the SF3 roster step.
- `voter.restrictedSignInPending` on `/s/[publicId]/vote`: replace with the SF2 email-and-token sign-in.
- Restricted member dispatch and voting-window behavior remain outside this sync.

## Commands run

- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- `pnpm check:tokens`
- `pnpm check:i18n`
- `pnpm build`

## Test results

- TypeScript: passed.
- ESLint: passed.
- Vitest: 30 test files passed, 127 tests passed.
- Design-token check: passed.
- i18n key check: passed, 504 keys checked.
- Production build: passed.

## Manual steps

- Confirm backend status migration and old-endpoint removal before connecting live mocks.
- Replace the temporary Restricted roster and sign-in stubs in later SF prompts.
- Remove or archive the legacy backend registration/approval API endpoints separately.
- Provision and verify Cloudinary, roster and email infrastructure in later backend prompts.

## Open questions

- None added by this implementation. Defaults from D1/D2/D6 were applied as written.

## Ambiguities from `docs/spec-sync/v4-delta.md`

- No delta ambiguity blocked D1, D2 or D6 in the frontend.
- SF2/SF3/SF4 replacement contracts are intentionally unresolved here, so temporary stubs are documented rather than guessed.

## Changes needed outside frontend

- Backend status migration and endpoint removal.
- Backend roster, dispatch and Restricted sign-in endpoints.
- Cloudinary and email infrastructure.
