# Specification Version 4: Change Register (v3 as built versus the owner's new specification)

Source files compared: the Version 3.0 specification (what the backend and frontend were built from) and the owner's new specification file `project_specification_malawian_digital_vote_hosting_analytics_platform.md` (call it **v4**).

Save this file as `docs/spec-sync/v4-delta.md` in **both** `backend/` and `frontend/`. The agents implement it. Save the owner's v4 file as `docs/spec-sync/owner-spec-v4.md` in both apps for reference (do not overwrite `docs/project-specification.md` yet).

## 0. How to read the v4 file

- v4 is a **reduced** document. It does not repeat many v3 sections (environments, i18n, reusable components, capacity notes, device and mobile rules, defaults, lifecycle details, hash formats). **Anything v3 specified and v4 does not mention stays exactly as built**, unless section 2 below says REMOVE or REPLACE.
- A few v4 sentences conflict with decisions that must not change (section 4). Those are **not implemented as written**.
- IDs below (D1 to D13) are used by the prompts.

## 1. Summary of what changes

| ID | Area | v3 as built | v4 requirement | Action | Apps |
| --- | --- | --- | --- | --- | --- |
| D1 | Positioning and copy | Closed Vote and Public Poll, church-centred copy | University of Malawi (UNIMA) context, non-SRC societies, Mode A (Restricted) and Mode B (Open) | ADJUST copy and labels | both |
| D2 | Station status model | DRAFT, REG_OPEN, REG_CLOSED, VOTE_OPEN, VOTE_CLOSED, ARCHIVED, CANCELLED | DRAFT, OPEN, CLOSED (plus ARCHIVED and CANCELLED kept as terminal states) | REPLACE | both |
| D3 | Mode A voter onboarding | Voters self-register (name and phone) and the host approves | Host-managed roster: Excel/CSV upload and manual entry (First Name, Last Name, Email Address) | REPLACE | both |
| D4 | Voting tokens | Token shown on screen at registration | One-use tokens emailed to each member by a host action "Dispatch Voting Invitations" | REPLACE | both |
| D5 | Voter sign-in (Mode A) | Token plus phone number | Registered email address plus one-use token | REPLACE | both |
| D6 | Removed Mode A features | Registration window, Estimated Voter Count, approval queue, reissue, block number, phone numbers and WhatsApp links, token display and status pages, device flags, mobile-only gate | Not in v4 | REMOVE | both |
| D7 | Email infrastructure | Host emails only | Abstracted dispatch queue with a multi-key, multi-provider pool and rate-limit failover | NEW | backend (frontend: dispatch UI) |
| D8 | Cloudinary | One folder, signed uploads, public_id queue cleanup | Dynamic Folder Mode, two signed presets, staging and promotion paths, named transformations, prefix purge, 2 MB check | REPLACE | both |
| D9 | Retention | 7 days (7 to 14 for pay-per-use) | 3 to 5 days after the election for temporary accounts, pay-per-use and non-premium results | ADJUST | both |
| D10 | Wizard | Step 0 basics, Step 1 positions, Step 2 nominees, Step 3 registration, Step 4 voting window | Step 1 group details and categories, Step 2 candidates, Step 3 roster, Step 4 dispatch, roster lock and voting window | REPLACE | frontend (backend: endpoints) |
| D11 | Analytics | Turnout equals ballots over approved voters | Turnout equals ballots over the roster size; invitation progress is shown | ADJUST | both |
| D12 | Payments | Legacy gateway (planned, never integrated) | OneKhusa (details in spec sections 7 and 10.1) | REPLACE wording; integration is a separate pack | both |
| D13 | Spreadsheet handling | Phone list parser | Excel and CSV roster parsing | NEW (client parses, server validates rows) | both |

## 2. Detailed requirements and decided resolutions

### D1 Positioning and copy
- Landing, footer and docs describe the platform for non-SRC university societies, churches, SACCOs, award hosts and SMEs, with UNIMA as the example.
- User-facing labels are **Restricted (Mode A)** and **Open (Mode B)**. Internal enum values stay `CLOSED_VOTE` and `PUBLIC_POLL` so existing code and tests keep working (documented mapping).

### D2 Station status model
- Statuses used in code and API: `DRAFT`, `OPEN`, `CLOSED`, plus `ARCHIVED` and `CANCELLED` as terminal states. Migrate existing values: `REG_OPEN` and `REG_CLOSED` do not exist anymore; `VOTE_OPEN` becomes `OPEN`; `VOTE_CLOSED` becomes `CLOSED`.
- Mode A and Mode B both go `DRAFT` to `OPEN` to `CLOSED`. A scheduled start keeps `vote_starts_at` (the station stays `DRAFT` until the scheduler opens it).
- Opening a Mode A station requires at least 1 roster member, a title, and at least 1 category with at least 2 candidates each.

### D3 Roster (Mode A)
- Fields: first name, last name, email address. Nothing else (no phone, no student or national ID).
- Import: the browser parses `.xlsx`, `.xls` or `.csv` (2 MB file limit) and shows a validation table; the backend receives **JSON rows** (up to 500 per request) and validates every row again. The backend never parses spreadsheet binaries (Workers CPU limit). Raw CSV text may also be posted for small files.
- Validation: email trimmed and lowercased, practical RFC 5322 syntax check, maximum 254 characters; names 1 to 100 characters, trimmed, control characters removed, **spreadsheet formula injection** neutralised (strip leading `=`, `+`, `-`, `@`, tab and carriage return, repeatedly); duplicates inside the file and against existing members are flagged. Rows with any error are never stored.
- Unique per station on lowercase email. Manual "Add Individual Member" uses the same validation and appends without touching existing rows.
- Edit and delete a member are allowed only while the station is `DRAFT` (default; owner may change).
- **Roster lock:** once status is not `DRAFT`, every roster write returns HTTP 403 with the message key `errors.roster.locked`, and the UI disables upload and manual entry.
- Roster size limit: default 2,500 members per station (`ROSTER_MAX_MEMBERS`, design ceiling 50,000); the free email quotas make larger electorates impractical (see D7).

### D4 Tokens and dispatch
- Spec text says tokens are pre-assigned at import and stored hashed. A hashed token cannot be emailed, so: **the token is generated at dispatch time** (and again at every resend), the HMAC hash is stored, and the plaintext exists only in the queued email job (encrypted at rest or deleted as soon as the job is sent). Import creates the member with no token yet.
- Member fields added: `voting_token_hash`, `token_dispatched_at`, `dispatch_status` (`NOT_SENT`, `QUEUED`, `SENT`, `FAILED`), `dispatch_attempts`, `last_dispatch_error` (a message key only), `failed_login_attempts`, `locked_until`, `has_voted`, `voted_at` (minute precision).
- Host action "Dispatch Voting Invitations": queues an email for every member that is `NOT_SENT` or `FAILED` (idempotent). A per-member **Resend** rotates the token and queues one email. Resend is allowed until the station is `CLOSED`.
- The email contains the group name, the voting link `/s/:publicId`, the member's token (format `TK-XXXX-XXXX-XXXX`, kept from v3), the voting window, and a do-not-share warning.
- The host may open voting before every email is sent; the confirmation shows how many members are not yet `SENT` and the queue keeps sending.

### D5 Voter sign-in (Mode A)
- The voter enters the registered **email address** and the **token**. The name is not used. A token is single-use: submitting the ballot sets `has_voted` (the "used" state).
- Lockout (kept): 5 wrong attempts on an email lock it for 15 minutes; 10 flag the member for the host. The locked error carries `params.waitMinutes`. Unknown emails and wrong tokens return the same message key.

### D6 Removed from Mode A
- Remove the code, routes, screens, translations, tests and docs for: self-registration, the status page, the on-screen token display, the approval queue and its actions (approve, reject, bulk, revoke, reissue, block number), the Estimated Voter Count and registration window, `close-registration` and `reopen-registration`, phone numbers, the phone normalizer and WhatsApp links, Mode A device flags and fingerprint use, and the mobile-only gate and its station setting (v4 does not mention it).
- Keep for Mode B: device identifier, soft fingerprint flag, IP throttling.
- Because nothing is deployed yet, dropping columns and tables is allowed in new migrations. Confirm this first (the prompts ask).

### D7 Email dispatcher
- `EmailDispatcherService` with provider adapters for **different** providers (Brevo, Resend, Mailjet) behind one interface (fetch only), a persistent job queue table, and a key pool table recording per-key daily limit, sent count, window start and cooldown.
- Key configuration comes from one Worker secret holding a JSON list (id, provider, api key, from address, daily limit); keys are never stored in the database or logged.
- On HTTP 429 or a quota error the key is marked saturated with a cooldown and the job goes to the next key; temporary errors retry with backoff (max 5); permanent errors mark the member `FAILED`.
- Processing runs from a Cron Trigger every minute in small batches (Workers CPU limit) and also on demand after a dispatch action. Host account emails (verification, reset, warnings) use the same dispatcher with higher priority.
- Free-tier capacity is a hard limit: three providers give roughly 600 emails per day in total. State this in the dispatch screen ("about N emails per day available") and in the docs. Creating several accounts at one provider breaks its terms; the pool rotates across distinct providers.

### D8 Cloudinary (spec section 10.4)
- Dynamic Folder Mode, `public_id` prefixes per environment: `{env}/staging/{host_id}/{draft_session_id}/{candidate_uuid}` for uncommitted uploads and `{env}/elections/{host_id}/{station_id}/candidates/{candidate_uuid}` for committed ones, with `{env}` from `CLOUDINARY_ENV_PREFIX` (`dev` or `prod`). Branding logo: `{env}/elections/{host_id}/{station_id}/branding/logo`. `asset_folder` mirrors the path under the root `voting-app`.
- Two **signed** presets: `candidate_photo_signed` and `host_branding_signed` (allowed formats `jpg, png, webp`, `overwrite: true`, deterministic `candidate_uuid` keys, incoming transformation `c_limit,w_800,h_800,q_auto:good`, tags `account_type` and `station_id`).
- Signing endpoint: keep the versioned route `POST /api/v1/host/stations/:id/uploads/sign` (the spec's `/api/media/sign-upload` is not used). It requires a host session and `status === DRAFT`.
- File size: the uploaded file must be at most **2 MB**; the browser compresses larger photos (accept originals up to 15 MB) before uploading, so ordinary phone photos still work.
- Promotion: when a candidate or logo record is saved, the backend renames the staging asset to the committed path (Cloudinary `rename`) and stores only the new `public_id` (candidates `cloudinary_public_id`, stations `logo_public_id`). A daily job deletes staging assets older than 48 hours.
- Delivery: named transformations `ballot_card_thumb` (`c_fill,g_face,w_320,h_320,f_auto,q_auto:eco`) and `ballot_card_placeholder` (`e_blur:1000,q_1,w_40`); the frontend builds image URLs from the cloud name and `public_id`.
- Purge: the retention job calls the Admin API to delete resources by prefix `{env}/elections/{host_id}/{station_id}/` and then the folder. Failures are retried on the next run. The earlier per-asset cleanup queue is not built.
- Owner console setup (manual): disable unsigned uploads, create the two presets, create the two named transformations, enable Strict Transformations, switch Automatic Backup off, confirm Dynamic Folder Mode.

### D9 Retention
- `RETENTION_DAYS` (default 4, allowed 3 to 5) after an election concludes: purge roster rows, emails, token hashes and (for temporary accounts) the account, and delete the Cloudinary prefix. Keep anonymized tallies. Premium archiving is unchanged. The 48-hour warning email stays.
- Texts: the temporary-account notice says "permanently deleted 3–5 days after your election concludes"; the long-term notice is unchanged; past results and candidate media for long-term free accounts are purged on the same schedule.

### D10 Wizard (frontend, with backend endpoints)
- Step 1 Group details and categories: group name, mode (Restricted or Open), optional logo (`host_branding_signed`), results visibility, categories. (The allow-abstain option stays unless the owner removes it.)
- Step 2 Candidates: signed uploads as in D8.
- Step 3 Roster (Restricted only): bulk upload with a live validation table (invalid rows in Red Ochre `#D62600`) and the "Add Member" form; Open stations skip it.
- Step 4 Dispatch and voting window: "Dispatch Voting Invitations" with progress, voting duration up to 24 hours, and the automatic roster lock when the station opens.
- The DRAFT station is created on the server at the first step, as built.

### D11 Analytics
- Turnout equals ballots submitted divided by roster size (Mode A); Mode B shows the ballots counter. Add invitation counts (sent, queued, failed) to the Mode A dashboard. Everything else stays (leaderboards, ties, audit, CSV).

### D12 Payments
- Spec sections 7 and 10.1 now describe OneKhusa. They are the owner's claims and remain **unverified** until the OneKhusa research pack confirms them. No payment integration is built in this sync; only names and wording change.

### D13 Spreadsheet libraries
- The frontend lazy-loads one parsing library on the roster step only. The npm package `xlsx` (SheetJS) has known unfixed advisories on npm; prefer `exceljs`, or use SheetJS from its official distribution only after checking advisories. Ask before adding any dependency. The backend adds no spreadsheet library.

## 3. Items v4 does not mention that stay as built

Host accounts and tiers (except the retention text), email verification flag, Mode B behaviour, ballot layout and submission rules, mandatory completion, results visibility modes, analytics engine, CSV export, ballot secrecy, rate limits and lockouts, hash formats, scheduler, environments (local, beta, official), i18n, the reusable component library, the Commissioner font, the API proxy approach, the allow-abstain option (owner to confirm), error key catalog.

## 4. v4 sentences that are NOT implemented as written

1. "pnpm monorepo / workspace handling for shared TypeScript interfaces" and "shared TypeScript DTOs": the apps stay separate; contracts are shared by copying documented files and test vectors.
2. "Cast votes are tied to an authenticated voter session": **ballot secrecy is non-negotiable**. `cast_votes` keeps no voter reference and no timestamp.
3. "Salted SHA-256 or Argon2 for tokens": tokens use keyed HMAC-SHA256 (Argon2 does not fit the Workers CPU limit).
4. `crypto.randomBytes` (Node only): use Web Crypto so the code runs on Workers.
5. Server-side parsing of `.xlsx` and `.xls`: not feasible on the free Workers CPU limit; see D3.
6. `POST /api/media/sign-upload`: the versioned route stays.
7. Prisma `createMany`: the project uses Drizzle batch inserts.
8. Backend hosting: spec section 7.3 mentions a production Node compute instance; the backend stays on Cloudflare Workers until the owner decides otherwise.

## 5. Owner decisions (confirmed: the defaults were accepted)

1. No database holds real data, so destructive migrations are acceptable. **Confirmed: yes.** (`NO DEPLOYED DATABASE EXISTS: yes`)
2. Roster size limit: **2,500 members per station** (`ROSTER_MAX_MEMBERS`, design ceiling 50,000).
3. The allow-abstain option **stays**.
4. The mobile-only gate is **removed completely**.
5. Internal enum names `CLOSED_VOTE` and `PUBLIC_POLL` **stay**; only user-facing labels change to Restricted (Mode A) and Open (Mode B).
6. Retention is **4 days** after the election (accepted range 3 to 5).
7. A host **can edit or delete a member** before voting opens, even after invitations were sent; a changed email gets a fresh token on resend.
8. The email pool uses **Brevo, Resend and Mailjet**.
9. The backend production host stays **Cloudflare Workers**.
10. Cloudinary keeps **`voting-app` as the asset folder root**, with the specification's `{env}/...` prefixes below it.
