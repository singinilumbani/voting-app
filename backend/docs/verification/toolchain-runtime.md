# Toolchain and Runtime Verification

Date: 2026-12-12

## What I checked

- Current branch: `fix/ambiguity-fixes`.
- Installed Node version: `v26.13.1`.
- `.nvmrc`: `22`.
- `package.json` engine: `node >=22` and `pnpm >=12`.
- Existing runtime spike documentation in `docs/runtime-spike.md:1-38`.

## Result

STOP: the installed Node major is 26, not 22.

The repository requires Node 22 by `.nvmrc`, and the package engine permits Node 22 or newer, but the task requires Node 22 as the verification baseline. No install, lint, test, server, migration, or Worker dry-run commands were run because the Node-major stop condition was met.

## Windows switch steps

### nvm-windows

1. Open a new elevated PowerShell or normal PowerShell.
2. Install Node 22:

```text
nvm install 22
```

3. Use it in the current shell and Windows session:

```text
nvm use 22
```

4. Open a new terminal and confirm:

```text
node -v
```

Expected output: `v22.x.x`.

### fnm

1. Open PowerShell.
2. Install Node 22:

```text
fnm install 22
```

3. Use it:

```text
fnm use 22
```

4. Confirm:

```text
node -v
pnpm -v
```

If fnm is not installed, use the fnm Windows installation method first, then repeat `fnm install 22` and `fnm use 22`.

## Deferred verification

The following items remain to run after switching to Node 22:

- `pnpm install --frozen-lockfile`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- `pnpm dev` and `GET /api/v1/health`
- `pnpm dev:worker` and `GET /api/v1/health`
- `pnpm exec wrangler deploy --dry-run`
- Neon/Worker database smoke test if configured
- Express-on-Workers confirmation
- Hono adoption check

## Existing runtime evidence

`docs/runtime-spike.md:1-38` records earlier Express-on-Workers evidence under Node v26.8.2, but it explicitly says Node 22 was not available and that Worker CPU/time and database checks remain unverified. It recommends retaining Express unless a compatibility problem is found.

No Hono fallback is established by that document or this verification run.

## What remains deployed-Worker-only

- Worker CPU time
- Subrequest counts
- Real network latency
- Cookie behavior across Vercel/Workers/Cloudflare
- Database/Neon behavior in the deployed Worker
- Worker cold-start and concurrency behavior

## One-sentence conclusion

Verification stopped because the current Node major is 26 while the repository and task require the Node 22 baseline.

## Recommended next action

Switch to Node 22 with nvm-windows or fnm, open a new terminal, confirm `node -v` is 22.x, and rerun this verification task.

## Manual work

- Install/use Node 22.
- Reopen the terminal after switching.
- Rerun the verification checklist under Node 22.
