# Round 4 Closure Verification

## P1-4 real verification feedback

The fresh host signup returned HTTP `202` and redirected to `/verify-email-pending`. The local scheduler sent the verification email (`SENT`, no `last_error`).

The user's real observation is recorded verbatim:

> "I clicked on the verification link a minue after it was sent and I was redirected to this page "http://localhost:3000/verification-link-expired" I doubt the account was verified"

Verdict: **FAIL / NOT VERIFIED**. The empty-state screenshots and `getComputedStyle` assertions could not be completed.

## Results

| Area | Result | Evidence |
|---|---|---|
| P1-4 | FAIL / NOT VERIFIED | Verification link redirected to `/verification-link-expired`. |
| Formula sanitation | PASS | 5-row fixture produced 2 valid and 3 invalid rows; formula prefixes were stripped in preview. |
| Missing-first-name row | PASS | `===` rendered an empty first name with "First name is required." |
| Invalid email row | PASS | "not-an-email" rendered "Invalid email address format". |
| Roster export | PASS | HTTP `200`; zero formula-prefixed CSV cells. |
| OPEN roster lock | PASS | Direct write HTTP `403`, `errors.roster.locked`. |
| Wrong-token unknown email | PASS | HTTP `401`, `errors.vote.invalidCredentials`, generic translated error. |
| Wrong-token formula email | PASS | HTTP `401`, `errors.vote.invalidCredentials`, identical generic translated error. |
| Cloudinary candidate/logo | BLOCKED | Sign endpoint HTTP `200`; browser upload failed generically. No live Cloudinary `error.message` observed. |
| Selection blur | SKIPPED | Upload did not complete. |
| 429 | NONE | No `429` occurred during the successful checks. |

## Formula evidence

- Desktop: [11-roster-formula-sanitized-desktop.png](./screenshots/04-restricted-roster-csv-validation-desktop.png)
- Mobile: [11-roster-formula-sanitized-mobile.png](./screenshots/04-restricted-roster-csv-validation-mobile.png)

Visible preview outcomes:

- `=SUM(1,1)` -> `SUM(1,1)`
- `++=cmd|' /C calc'!A0` -> `cmd|' /C calc'!A0`
- `@evil` -> `evil`
- `===` -> empty first name, missing-name validation
- `not-an-email` -> invalid-email validation

## Export and lock

- Export HTTP `200`
- Export header: `first_name,last_name,email,dispatch_status,has_voted`
- Formula-prefixed export cells: `0`
- OPEN write HTTP `403`
- Message key: `errors.roster.locked`

## Wrong-token evidence

Both direct requests used `TK-AAAA-BBBB-CCCC`:

- `unknown@example.test`: HTTP `401`, `errors.vote.invalidCredentials`
- `formula1@example.test`: HTTP `401`, `errors.vote.invalidCredentials`
- Rendered copy: "The email address or token is incorrect."

Screenshot: [11-restricted-generic-error-desktop.png](./screenshots/11-restricted-generic-error-desktop.png)

## Cloudinary evidence

- Candidate sign endpoint: HTTP `200`
- Browser upload result: "Image upload failed"; "The image could not be uploaded. Try again."
- Live Cloudinary `error.message`: not observed
- Logo upload: not reached

Screenshot: [11-cloudinary-error-desktop.png](./screenshots/11-cloudinary-error-desktop.png)

## Roster pagination mismatch

The live roster call emitted Zod issues for `total`, `page`, and `pageSize` with `invalid_type`. The backend currently returns `members` and `counts`, while the frontend schema requires pagination fields.

## Cleanup

`RATE_LIMIT_RESTORED: YES`
