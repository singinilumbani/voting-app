# SYNC-F4: Voter flow

- Date: 2026-12-12
- Goal: Implement D5 Restricted voter sign-in and the voter-facing parts of D8.

## Files created

- `src/components/voter/RestrictedSignIn.tsx`
- `src/components/voter/RestrictedSignIn.test.tsx`
- `src/components/voter/VoterStatusCard.tsx`
- `src/components/voter/VoterStatusCard.test.tsx`
- `src/components/voter/OpenModeBallot.tsx`
- `src/lib/voter/candidate-image.ts`
- `src/lib/voter/candidate-image.test.ts`
- `src/app/s/[publicId]/results/page.test.tsx`
- `docs/implementation-log/SYNC-F4-voter-flow.md`

## Files changed

- `src/app/s/[publicId]/page.tsx`
- `src/app/s/[publicId]/vote/page.tsx`
- `src/app/s/[publicId]/ballot/page.tsx`
- `src/app/s/[publicId]/results/page.tsx`
- `src/components/voter/BallotExperience.tsx`
- `src/components/voter/BallotExperience.test.tsx`
- `src/lib/api/schemas.ts`
- `src/lib/api/voting.ts`
- `src/lib/voter/voter-entry.test.ts`
- `src/mocks/handlers.ts`
- `src/locales/en.json`
- `src/styles/globals.css`
- `src/components/route-smoke.test.tsx`
- `docs/screens.md`

## Files deleted

- None in F4.

## Decisions and deviations

- Restricted stations in `OPEN` show email/token sign-in; Open stations go directly to the ballot. Non-open states show the scheduled start, results visibility guidance, or cancellation notice as applicable.
- Sign-in submits normalized email and token to the versioned public vote-entry endpoint. Email and token remain in component state only. Unknown email and invalid token errors share the generic credential message; lockout includes `waitMinutes`, and an already-voted response offers results.
- Mode B device ID and fingerprint behavior remains isolated to the Open ballot component.
- Ballot image components now carry Cloudinary `public_id` values internally and build delivery URLs with the named thumbnail/placeholder transformations. Legacy URL fields are ignored rather than treated as public IDs.
- Abstention counts are rendered when provided either as an `abstentions` value or an `ABSTAIN` result row.
- No backend code or Cloudinary account settings were changed.

## Commands run and results

- `pnpm exec vitest run src/components/voter/VoterStatusCard.test.tsx src/components/voter/RestrictedSignIn.test.tsx src/components/voter/BallotExperience.test.tsx src/lib/voter/voter-entry.test.ts src/app/s/[publicId]/results/page.test.tsx` — passed, 24 tests.
- `pnpm typecheck` — passed.
- `pnpm lint` — passed.
- `pnpm test` — passed, 41 files and 158 tests. The test environment reports that canvas `getContext()` is not implemented; tests still pass.
- `pnpm check:tokens` — passed.
- `pnpm check:i18n` — passed, 589 keys checked.
- `pnpm build` — passed. Next.js reports the existing `middleware` convention deprecation warning.

## Manual steps for me

- Verify the deployed backend supports `POST /api/v1/public/stations/:publicId/vote/enter` with `{ email, token }`, returns the documented ballot session and candidate Cloudinary public IDs, and emits the documented generic, locked (`params.waitMinutes`), and already-voted error keys.
- Ensure the Cloudinary named transformations from D8 exist and `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` is configured in the frontend deployment.
- Smoke-test Restricted and Open stations against the deployed API, including scheduled DRAFT, CLOSED, CANCELLED, invalid credentials, locked, already-voted, and results visibility states.

## Changes needed outside frontend

- No outside files were changed. The frontend integration depends on the backend contract and Cloudinary setup listed in the manual steps above; no additional backend changes were identified from the refreshed API reference and handoff.

## Open questions

- None blocking implementation. Results availability remains governed by the station's configured results visibility and the backend results endpoint.
