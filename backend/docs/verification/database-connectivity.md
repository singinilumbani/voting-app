# Local PostgreSQL Connectivity Verification

Date: 2026-12-12

## What I checked

- Read `.env.local` only structurally; no connection string or password was printed.
- Added `scripts/check-db-connection.mjs` and package script `db:check`.
- Ran `pnpm db:check`.
- Checked `psql --version`.
- Checked PostgreSQL Windows service status with `Get-Service`.
- After both URLs passed TCP and `select 1`, found no public/Drizzle migration table and ran `pnpm db:migrate` against `vote_app_dev` only.
- Confirmed the Drizzle migration journal count afterward.

## Parsed database settings

Values are summarized; passwords are intentionally hidden.

| Variable | Host | Port | Database | User | Password |
| --- | --- | --- | --- | --- | --- |
| `DATABASE_URL` | `localhost` | `5432` | `vote_app_dev` | `vote_user` | `(hidden)` |
| `TEST_DATABASE_URL` | `localhost` | `5432` | `vote_app_test` | `vote_user` | `(hidden)` |

Source: `.env.local` and `src/db/node-postgres-client.ts:1-25`.

## Connection results

Command:

```text
pnpm db:check
```

Output categories, with all passwords hidden:

```text
DATABASE_URL: host=localhost port=5432 database=vote_app_dev user=vote_user password=(hidden) OK
TEST_DATABASE_URL: host=localhost port=5432 database=vote_app_test user=vote_user password=(hidden) OK
```

Both URLs passed TCP connection and `SELECT 1`.

## Tool/service status

- `psql --version`: `psql (PostgreSQL) 17.4`
- PostgreSQL Windows service:
  - `postgresql-x64-17`
  - Status: `Running`
  - Start type: `Automatic`

## Migration status

Before migration, the read-only check found no `drizzle.__drizzle_migrations` table. Because both database URLs passed connectivity, `pnpm db:migrate` was allowed against `vote_app_dev`.

The first migration attempt stopped because the migration script does not load `.env.local` automatically. Supplying the `.env.local` variables to the process and rerunning `pnpm db:migrate` succeeded.

Read-only confirmation afterward:

- Drizzle migration journal row count: `15`
- Migration SQL files present: `0000` through `0014`

Result: the dev database migration journal is up to date after the migration run.

## Exact Windows failure fixes

### ECONNREFUSED / nothing listening

1. Open `services.msc`.
2. Start `postgresql-x64-17` or the matching PostgreSQL service.
3. Set it to Automatic if it is not already.
4. Confirm the listening port in pgAdmin or PostgreSQL configuration.
5. Update `.env.local` port only if PostgreSQL is not on `5432`.

Do not expose the password in commands or logs.

### TIMEOUT

1. Confirm PostgreSQL is running and listening on `127.0.0.1` or `localhost`.
2. Find the port in `postgresql.conf` or pgAdmin Server Properties.
3. Check Windows Firewall for an inbound rule for the PostgreSQL TCP port.
4. Retry `pnpm db:check`.

### AUTH_FAILED / SQLSTATE 28P01

1. Open pgAdmin 4.
2. Connect with a known superuser or administrator role.
3. Open Login/Group Roles.
4. Open `vote_user`.
5. Set or reset its password on the Definition pane.
6. URL-encode the password in `.env.local`.
7. Grant the role access to `vote_app_dev` and `vote_app_test`.
8. Retry `pnpm db:check`.

### DATABASE_MISSING / SQLSTATE 3D000

1. In pgAdmin 4, right-click Databases.
2. Create `vote_app_dev`.
3. Create `vote_app_test`.
4. Set the owner to `vote_user` if the role will own both databases.
5. Re-run `pnpm db:check`.

### ROLE_MISSING / SQLSTATE 28000 or 42704

1. In pgAdmin 4, open Login/Group Roles.
2. Create `vote_user`.
3. Enable Login.
4. Set a password.
5. Grant CONNECT on both databases.
6. For migration use, grant schema/table privileges or make `vote_user` the database owner.
7. Re-run `pnpm db:check`.

### OTHER / unknown SQLSTATE

1. Record only the SQLSTATE/code, not the connection string or password.
2. In pgAdmin 4, open PostgreSQL logs or Windows Event Viewer.
3. Correct only the specific database, role, host or pg_hba issue identified by the code.

## How to find the PostgreSQL port

1. Open pgAdmin 4.
2. Select the server and open Properties/Connection.
3. The Port field shows the listener port.
4. Confirm `postgresql.conf` contains `port = <port>`.
5. Ensure the `.env.local` URLs use that port.

## Resetting the postgres superuser password safely

1. Stop PostgreSQL or use pgAdmin only if the existing administrator login still works.
2. Locate `pg_hba.conf` for PostgreSQL 17.
3. Make a backup copy.
4. Temporarily change the local TCP entry for `postgres` to `trust` only if no remote/untrusted network can access the port.
5. Restart PostgreSQL.
6. Connect locally and set the password:

```sql
ALTER ROLE postgres WITH PASSWORD 'replacement-password';
```

7. Restore the original `pg_hba.conf` immediately.
8. Restart PostgreSQL again.
9. Verify local authentication.

Do not leave `trust` enabled after the reset.

## URL-special passwords

PostgreSQL URL passwords must percent-encode URL-sensitive characters:

- `@` -> `%40`
- `:` -> `%3A`
- `/` -> `%2F`
- `#` -> `%23`
- `?` -> `%3F`
- `%` -> `%25`

Prefer a password without raw URL delimiters. Regenerate the password in pgAdmin 4 or PostgreSQL and encode it when written into `.env.local`.

Never commit `.env.local` or paste its password in logs or chat.

## Database migration script behavior

- `pnpm db:migrate` loads `process.env` explicitly.
- It does not auto-load `.env.local`.
- `src/db/scripts/migrate.ts:12-13` requires `DATABASE_URL`.
- The read-only migration check found no Drizzle table, then the migration was run with `.env.local` exported into the process.

## One-sentence conclusion

Both local PostgreSQL URLs connect successfully and the dev migration journal is now up to date with 15 migrations.

## Recommended next action

Keep PostgreSQL 17 running, confirm test database migrations are applied before test runs, and load `.env.local` explicitly whenever invoking scripts that read `process.env`.

## Manual work

- If migrations are reset or schemas change, run `pnpm db:migrate` with the `.env.local` variables supplied to the process.
- Keep the `vote_user` role password synchronized with both database URLs.
- Do not place database passwords in source control or tool output.
