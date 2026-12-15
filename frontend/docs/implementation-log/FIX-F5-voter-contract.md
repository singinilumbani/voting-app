# FIX-F5: Voter-facing contract alignment

- Date: 2026-12-13
- Goal: align public results, sign-in lockout parameters, API-key translations, audit copy, abstain rows, and password limits with the refreshed backend contract.

## Findings

- `docs/reference/error-keys.md` was copied from `backend/docs/error-keys.md`.
- The API catalog contains 98 error/status keys; `src/locales/en.json` now contains every catalog key.
- Public results previously derived leaders/ties from counts. The backend returns `isLeader` and `isTie`, and the frontend now uses those flags.
- The backend public results response includes `abstainCount` and `abstainPercent`; the frontend now displays the API-provided Abstain row.
- Restricted sign-in already read only `params.waitMinutes`; a test now proves an alternative `wait_minutes` parameter is ignored.
- The backend password policy is minimum 12 and maximum 128. The frontend shared constants, API schemas, UI validation, helper text, and strength meter now use that policy.
- The audit drawer now says “Station-wide check-in activity” and remains free of candidate data.

## Files created

- `scripts/check-api-keys.mjs`
- `src/components/ui/AbstainLeaderboardRow.tsx`
- `docs/implementation-log/FIX-F5-voter-contract.md`

## Files changed

- `package.json`
- `ci/github-workflows/frontend-ci.yml`
- `docs/DEVELOPMENT.md`
- `docs/screens.md`
- `docs/reference/error-keys.md`
- `src/app/s/[publicId]/results/page.tsx`
- `src/app/s/[publicId]/results/page.test.tsx`
- `src/components/host/StationAnalytics.tsx`
- `src/components/host/StationAnalytics.test.tsx`
- `src/components/voter/RestrictedSignIn.test.tsx`
- `src/components/auth/AuthDialog.tsx`
- `src/components/auth/AuthPages.tsx`
- `src/components/auth/auth.test.tsx`
- `src/components/host/HostPages.tsx`
- `src/lib/api/auth.ts`
- `src/lib/api/schemas.ts`
- `src/lib/i18n.ts`
- `src/lib/i18n.test.tsx`
- `src/lib/shared/constants.ts`
- `src/locales/en.json`
- `src/mocks/handlers.ts`

## Decisions and deviations

- `check:api-keys` parses every key table row in `docs/reference/error-keys.md` and requires a matching translation path in `src/locales/en.json`.
- Unknown runtime keys now show `errors.unknown` in production. Development still returns the raw key and warns.
- The public results page uses API `percentage`, `isLeader`, and `isTie` values. It no longer derives leaders or ties.
- The shared `AbstainLeaderboardRow` component is used by public results and host analytics.
- Password validation uses `PASSWORD_POLICY` from `src/lib/shared/constants.ts`.
- The audit drawer title and aria-label now explicitly say “Station-wide check-in activity”.
- No React Icons dependency or provider logo files were added.

## API keys without dedicated screen treatment

The following catalog keys have translations and generic error/banner treatment, but no dedicated screen-specific state:

- `errors.email.payload_invalid`
- `errors.email.payload_secret_missing`
- `errors.email.permanent`
- `errors.email.temporary`
- `errors.rate_limit.not_configured`
- `errors.resource.conflict`
- `errors.resource.not_found`
- `errors.route.not_found`
- `errors.cloudinary.folder_purge_failed`
- `errors.cloudinary.prefix_purge_failed`
- `errors.cloudinary.staging_purge_failed`
- `errors.cloudinary.rename_failed`
- `errors.cloudinary.signing_failed`
- `errors.cloudinary.staging_prefix_invalid`
- `errors.cloudinary.candidate_uuid_required`

These keys are backend-only or receive the existing generic API error treatment. `errors.vote.not_approved` is not received by the v4 voter flow because approval was removed.

## Commands run

- `git branch --show-current`
- `pnpm check:api-keys`
- `pnpm exec vitest run src/app/s/[publicId]/results/page.test.tsx src/components/host/StationAnalytics.test.tsx src/components/voter/RestrictedSignIn.test.tsx src/lib/i18n.test.tsx src/components/auth/auth.test.tsx`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- `pnpm check:tokens`
- `pnpm check:i18n`
- `pnpm check:api-keys`
- `pnpm check:docs`
- `pnpm build`
- `git status --short`

## Test results

- Targeted voter-contract tests: passed.
- `pnpm check:api-keys`: passed, 98 catalog keys checked.
- `pnpm typecheck`: passed.
- `pnpm lint`: passed.
- `pnpm test`: passed, 44 test files and 181 tests.
- `pnpm check:tokens`: passed.
- `pnpm check:i18n`: passed, 605 keys checked.
- `pnpm check:docs`: passed, 22 Markdown files checked.
- `pnpm build`: passed.

## Manual steps

- Verify the live backend returns `isLeader`, `isTie`, `abstainCount`, and `abstainPercent` for public results and analytics.
- Verify the live backend's `params.waitMinutes` shape for locked Restricted sign-in.
- Verify the backend error-key catalog remains synchronized with `src/locales/en.json`.

## Open questions

- None blocking frontend implementation.

## Changes needed outside frontend

- No backend source changes were made. The backend error-key catalog was copied into the frontend reference.

## Spec contradictions

- None found. The frontend now uses API-provided leader/tie/abstain fields and the backend password policy.
