# M12 Load-Test Status

Date: 2026-12-12

## What I checked

- `load-test/vote-flow.js`
- `docs/load-test-plan.md`
- `docs/implementation-log/M12-test-hardening.md`
- Git history for `load-test` and `docs/load-test-plan.md`
- Result-like files under `load-test/` and coverage output
- Local k6 installation with `k6 version`
- Current rate-limit and staging configuration code
- v4 delta entries affecting the load journey

## Verdict: PREPARED BUT NOT RUN

M12 was created and documented, but no load test result was executed or committed.

Evidence:

- M12 log explicitly says load test was not executed: `docs/implementation-log/M12-test-hardening.md:7-9,63-64`.
- Load-plan end says the script was not run: `docs/load-test-plan.md:88-94`.
- No load-result JSON, CSV, HTML, text or screenshot exists under `load-test/`.
- No coverage directory result was included as a load-test result.
- Git history contains the M12 feature commit `fa93717` which added the script and plan, but no later run-result commit or result file was found.
- `git log --all --oneline -- load-test docs/load-test-plan.md` shows the M12 prep commit and earlier baseline checkpoints only.

## M12 prepared run profile

- Target: 2,500 unique voters by default.
- Ramp: 1 to 5 VUs over 5 minutes, 15 VUs over 10 minutes, 30 VUs over 10 minutes, configurable steady 30-VU stage default 125 minutes, then 1 minute ramp-down.
- Script journey: registration, bulk approval, status polling, vote entry and ballot submit.
- Thresholds:
  - p95 HTTP duration below 1,000 ms
  - journey error rate below 5%
- 429 responses are counted as failures and as `rate_limited_requests`.
- The script extrapolates linear request rate to requests/minute and requests/day.
- No observed result values exist, so error rate, p95 latency, 429 count and confirmation of capacity cannot be reported.
- The 2,500-voter recommendation remains provisional and was not confirmed or changed.

## Worker free-limit comparison

The plan compares an observed request rate against:

- 100,000 requests/day
- 1,000 requests/minute
- 10 ms CPU/request

There are no run measurements. The script did not provide 429 counts or p95 results because it was never run.

## k6 status

`k6 version` returned command-not-found. k6 is not installed in the current Windows environment.

## Windows setup and run procedure

Do not run this procedure until the v4 script is replaced or rewritten. The current script is obsolete for v4.

1. Install k6:
   - Winget: `winget install k6`
   - Chocolatey: `choco install k6`
2. Open PowerShell in `L:\voting-app\backend`.
3. Target only staging or local loopback:
   - Local: start `pnpm dev:worker`
   - Staging: verify the exact staging Worker and staging database first.
   - Never target a production hostname or production database.
4. Set the current script variables in PowerShell, without printing secrets:
   - `K6_TARGET=local|staging`
   - `K6_STAGING_URL=<explicit staging HTTPS URL>`
   - `HOST_SESSION_COOKIE=<host_session cookie>`
   - `STATION_ID=<station UUID>`
   - `PUBLIC_ID=<public ID>`
   - `CATEGORY_ID=<category UUID>`
   - `CANDIDATE_ID=<candidate UUID>`
   - Optional `TOTAL_VOTERS=<small smoke count or 2500>`
   - Optional `STEADY_MINUTES=<controlled duration>`
5. For local mode, the script is fixed to `http://127.0.0.1:8787`.
6. For staging mode, the script rejects a hostname containing `prod` or `production`.
7. To avoid accidental application-limit noise, use a staging-only database and confirm any staging-specific rate-limit configuration. The code does not contain a staging-only rate-limit multiplier or staging-only limit switch in `src/`.
8. Do not lower production limits. Use multiple controlled egress IPs only if the staging environment is configured for infrastructure testing.
9. Record:
   - target and database identity
   - ramp profile
   - attempted voters
   - error rate
   - p95 latency
   - `rate_limited_requests`
   - projected requests/minute and requests/day
   - k6 run logs as JSON/CSV if exported
   - Cloudflare Worker CPU time and subrequest counts
10. Save result artifacts outside source control or in a location the repository does not require; do not commit secrets or cookies.

## Cloudflare dashboard CPU and subrequests

1. Open Cloudflare Dashboard.
2. Open Workers & Pages.
3. Select the staging Worker.
4. Open Metrics.
5. Choose the exact load-test time window.
6. Read CPU time distributions/request details.
7. Review subrequest counts and errors for representative requests.
8. Record p50/p95 CPU time and confirm whether the 10 ms request CPU limit is exceeded.
9. Confirm whether the 50-subrequest-per-invitation limit is approached or exceeded.
10. Do not infer Worker CPU from k6 HTTP latency.

## Production-accident risks in the script

Hard-coded or dangerous inputs:

- Local target is hard-coded to `http://127.0.0.1:8787`.
- Staging URL is supplied through `K6_STAGING_URL`.
- Staging mode rejects hostnames containing `prod` or `production`, but this is only a name guard and can miss a production hostname with no such token.
- `HOST_SESSION_COOKIE` can authenticate a real host session; it must be staging-only.
- `PUBLIC_ID`, `STATION_ID`, `CATEGORY_ID` and `CANDIDATE_ID` can point at production resources if copied incorrectly.
- The script has no explicit database guard. It depends on URL, credentials and manual verification.
- The script creates 2,500 unique registration attempts and a bulk approval call, so rerunning it against the wrong environment can create real staging or production data.

There is no hard-coded production URL in the script. It dynamically uses `K6_STAGING_URL` or loopback, but the environment variable can still be misconfigured.

## V4 load-script obsolescence

Obsolete steps:

- Public Restricted self-registration at `/register`
- Registration response token
- Host bulk approval
- Public `/status` polling
- Phone-number and registration-flag setup
- Registration window/voter-cap assumptions

Retained step:

- Public Restricted `vote/enter`
- Public Restricted `vote/submit`
- Public Poll behavior remains separate

Required v4 load steps:

1. Create a Restricted station and category/candidate setup.
2. Import a roster in chunks of 500 JSON rows.
3. Verify duplicate/invalid-row behavior.
4. Dispatch invitations for all eligible members.
5. Wait for the email queue or process it through the staging queue.
6. Enter Restricted voting with `{ email, token }`.
7. Submit exactly one ballot per member.
8. Use 20 or the configured batch for controlled concurrency.
9. Measure 429, roster, dispatch, queue and ballot metrics separately.
10. Confirm the new status lock prevents roster writes after OPEN.

## Staging-only rate-limit multiplier

No staging-only rate-limit multiplier or staging-load-test flag exists in `src/`. The code has fixed/normal application rate-limit construction and Cloudflare binding values. A staging-only load test must use a staging binding/config or a deliberate controlled egress setup, not a production code bypass.

## Command results

- `k6 version`: command-not-found in this Windows session.
- `git log --all --oneline -- load-test docs/load-test-plan.md`: M12 prep commit `fa93717` plus baseline checkpoint commits; no run-result commit found.

## One-sentence conclusion

M12 is PREPARED BUT NOT RUN: the script and plan exist, k6 is absent, no run output or measured capacity results exist, and the 2,500-voter recommendation remains provisional.

## Recommended next action

Install k6 manually, stage a fresh v4 Restricted station and roster, rewrite or replace the old registration/approval script with the v4 import/dispatch/sign-in/submit flow, and run only against an explicitly verified staging Worker and staging database.

## Manual work

- Install k6 with winget or Chocolatey.
- Verify staging Worker URL and database.
- Prepare a staging host session and new v4 station.
- Create 2,500 roster members in 500-row import calls.
- Dispatch invitations and verify queue delivery.
- Read Cloudflare CPU/subrequest metrics and save run artifacts without secrets.
