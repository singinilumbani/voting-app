# Password Hash Timing Verification

Date: 2026-12-12

## What I checked

- The real PBKDF2-SHA256 implementation in `src/services/password-hasher.ts:14-68`.
- The configured default and environment handling in `src/config/env.ts:26-27,118-148`.
- Local `.env.local`, test config usage, `.dev.vars.example`, `wrangler.toml`, deployment docs and build prompts.
- Hash parsing and verification in `src/shared/crypto/hash-formats.ts:64-85` and `src/services/password-hasher.ts:38-48`.
- Login call and whether successful verification upgrades a stored hash in `src/services/host-auth.service.ts:125-145`.
- The existing benchmark in `scripts/benchmark-password.ts:1-29` and runtime note in `docs/runtime-spike.md:30-38`.

## Real implementation

The hasher uses Web Crypto:

- Algorithm: `PBKDF2-SHA256`
- Salt length: 16 bytes
- Derived key: 256 bits
- Stored format: `pbkdf2-sha256$<iterations>$<base64url-salt>$<base64url-hash>`

Evidence:

- Import and derivation: `src/services/password-hasher.ts:52-68`.
- Stored iteration count formatting: `src/services/password-hasher.ts:24-35`.
- Verification parses the stored iteration count and derives with that value: `src/services/password-hasher.ts:38-48` and `src/shared/crypto/hash-formats.ts:64-85`.

## Configured values

- Backend default: `PASSWORD_HASH_ITERATIONS=5000` in `src/config/env.ts:26-27`.
- Container uses the config default unless a test/custom hasher is supplied: `src/container.ts:55-58`.
- Local ignored `.env.local` currently contains an explicit password-iteration setting of 100,000. Secrets and all environment values are redacted here.
- Test host-auth integration setup explicitly uses 1,000 iterations in `src/controllers/host-auth.integration.test.ts:29,137,174`.
- `.dev.vars.example` does not set `PASSWORD_HASH_ITERATIONS`; therefore it inherits the 5,000 default unless supplied externally.
- `wrangler.toml` does not set `PASSWORD_HASH_ITERATIONS`; deployed Workers inherit the 5,000 default unless the Worker secret/variable is configured.
- The build prompt example sets 100,000 in `docs/build-prompts/copilot_backend_build_prompts.md:176`, but that is a prompt example, not the runtime default.
- Existing local/runtime docs describe the 5,000 default and earlier 5,000/10,000/100,000 Node measurements.

## Benchmark

Script:

- `scripts/bench-password-hash.mjs`

It mirrors the real `crypto.subtle.importKey(PBKDF2)` plus `crypto.subtle.deriveBits(PBKDF2-SHA256)` derivation exactly enough for the requested local check. It ran 30 derivations per iteration after a warm-up derivation.

Command:

```text
pnpm exec node scripts/bench-password-hash.mjs
```

Node version: `v26.13.1`

| Iterations | Median ms | P95 ms |
| --- | ---: | ---: |
| 1,000 | 0.649 | 0.778 |
| 5,000 | 2.512 | 2.585 |
| 10,000 | 4.760 | 5.156 |
| 25,000 | 11.862 | 13.827 |
| 50,000 | 23.913 | 26.274 |
| 100,000 | 47.103 | 49.562 |
| 210,000 | 97.641 | 100.441 |
| 600,000 | 277.876 | 289.059 |

The OWASP-recommended PBKDF2-HMAC-SHA256 work factor is 600,000 iterations. This benchmark shows 600,000 iterations at about 277.876 ms median locally.

The largest iteration count in this run whose Node median is at most about 3 ms is 5,000 iterations.

## Worker measurement limitation

These are Node.js measurements only. They are estimates, not Workers CPU measurements. Timers such as `Date.now()` and `performance.now()` do not reliably advance during CPU-bound Worker work, so CPU time cannot be measured accurately from inside the Worker.

## Real-world deployed staging check

Use one of these methods:

### Cloudflare dashboard

1. Open Cloudflare Dashboard.
2. Open Workers & Pages.
3. Select the staging voting-app Worker.
4. Open Metrics.
5. Select a short 15-minute or 1-hour window.
6. Log in several times to the host account while watching the request.
7. Open the Worker invocation/request detail and read its CPU time.
8. Repeat for at least 5 successful logins and 5 failed logins if staging permits.
9. Compare the observed CPU time with the 10 ms free-plan limit; record the p50 and p95 invocation CPU time without recording passwords or tokens.

### Wrangler tail

Run:

```text
pnpm exec wrangler tail --format json
```

Then log in several times from the staging host UI. In each JSON event, inspect only the request's CPU-time/duration fields and the URL/status; do not output headers, secrets, tokens or credentials. Stop tailing after the sample is complete.

Use at least 10 samples from the staging Worker. The tail output is not a replacement for Cloudflare Metrics because Node timer or wall-clock fields are not the same as CPU time.

## Stored-hash verification

Changing the default does not break existing logins:

- `Pbkdf2PasswordHasher.verify` parses `algorithm`, `iterations`, `salt` and `hash` from the stored format.
- It derives using `parsed.value.iterations`, not the current constructor default.
- A login therefore verifies a 1,000-, 5,000-, 100,000- or 600,000-iteration stored hash using the count embedded in that hash.

Evidence:

- Stored format parsing: `src/shared/crypto/hash-formats.ts:64-85`.
- Stored iteration use in verify: `src/services/password-hasher.ts:38-48`.
- Login calls `passwordHasher.verify(password, user.passwordHash)`: `src/services/host-auth.service.ts:125-145`.

No automatic rehash-at-login upgrade was found. A successful login only verifies and updates session/account fields; it does not rewrite `passwordHash` to the new configured iteration count.

## Options and recommendation

- **Keep low beta default with login upgrade:** retains 5,000 or a measured low count now, verifies stored hashes with embedded iterations, and rewrites the hash after successful login when it is below the configured target.
- **Paid Worker plan:** raises the CPU limit and permits tuning toward 600,000, but does not remove the need to observe real staging CPU.
- **Both:** retains a low beta default and gradual login upgrades while funding or enabling a paid tier for final OWASP-oriented work.

Recommendation: use the low default now (5,000) for beta, implement gradual rehash-at-login with the stored iteration count as the source of verification, and raise iterations toward 600,000 only after staging dashboard measurement plus a paid-plan decision. This is the least risky option because the hash format already supports mixed work factors and existing logins remain valid.

## One-sentence conclusion

The current runtime default is 5,000 iterations, but the local ignored environment raises it to 100,000 locally, and Node median timings show that 5,000 is roughly 2.512 ms while 600,000 is roughly 277.876 ms, so Worker CPU must be measured before choosing the OWASP work factor.

## Manual work

- Inspect Cloudflare staging Metrics or run `pnpm exec wrangler tail --format json` during 10+ login attempts.
- Decide whether to remain free-plan beta or move to a paid Worker plan.
- If retaining low beta iterations, implement rehash-at-login.
- Do not add secrets or environment values to this report or source logs.
