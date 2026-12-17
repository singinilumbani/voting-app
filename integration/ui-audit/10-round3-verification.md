# Round 3 Verification

| Area | Result | Evidence |
|---|---|---|
| Restricted Roster DRAFT | PASS | CSV validation, individual-member controls, search/filter UI, and DRAFT screenshots captured. |
| Formula-injection row | FAIL | The `=SUM(1,1)` prefix remained visible in the validation table instead of being stripped/sanitized before display/export. |
| Restricted Roster OPEN locked | PASS | Desktop and Mobile showed `OPEN`, the lock explanation, and disabled roster management. Direct write returned HTTP 403. |
| Roster direct write message key | PASS | `POST /api/v1/host/stations/:id/roster/members` returned `errors.roster.locked`. |
| Wrong/unknown Restricted token | PASS | Two wrong-token attempts rendered a translated token-length message with no raw key. No real account lockout was triggered. |
| P1-4 verified 0-station host | SKIPPED | No real email base was provided. |
| Cloudinary candidate upload | BLOCKED (Cloudinary console setup required) | Signed-upload endpoint returned HTTP 200; browser then showed "The image could not be uploaded. Try again." |
| Cloudinary group logo upload | SKIPPED | The live uploader label was not reached reliably by the script. |
| Ballot photo blur | SKIPPED | Upload did not succeed, so selection blur could not be tested. |
| Health | PASS | Direct HTTP 200 and frontend proxy HTTP 200. |
| Temporary rate limit | PASS | `429` did not block the successful audit checks. |

## Roster DRAFT evidence

- Desktop: [10-restricted-roster-draft-desktop.png](./screenshots/10-restricted-roster-draft-desktop.png)
- Mobile: [10-restricted-roster-draft-mobile.png](./screenshots/10-restricted-roster-draft-mobile.png)
- CSV validation: [desktop](./screenshots/04-restricted-roster-csv-validation-desktop.png), [mobile](./screenshots/04-restricted-roster-csv-validation-mobile.png)
- Machine evidence: [.tmp/04-setup-wizard-results.json](./.tmp/04-setup-wizard-results.json)

## Roster OPEN locked evidence

- Desktop: [10-restricted-roster-locked-desktop.png](./screenshots/10-restricted-roster-locked-desktop.png)
- Mobile: [10-restricted-roster-locked-mobile.png](./screenshots/10-restricted-roster-locked-mobile.png)
- Direct write: HTTP `403`
- Message key: `errors.roster.locked`

## Formula-injection observation

The Round 3 fixture was tested at the Roster CSV validation step. It produced 2 valid and 2 invalid rows. The `=SUM(1,1)` first-name value remained in the validation table. It should be stripped to a safe display/export value before confirmation. This is an open code defect until a focused fix and export regression test are complete.

## Cloudinary evidence

The candidate photo attempt reached `/api/v1/host/stations/:id/uploads/sign` with HTTP `200`, but the browser Cloudinary upload UI reported:

- "The image could not be uploaded. Try again."

The signed endpoint success combined with upload failure indicates Cloudinary console/preset configuration or delivery setup as the owner action. No secret or signed payload is included here.

Screenshot: [10-cloudinary-upload-desktop.png](./screenshots/10-cloudinary-upload-desktop.png)

## P1-4

The optional real email base was not provided, so P1-4 is `SKIPPED (No fresh verified email base provided)`. The existing component styling remains `material-symbols-outlined`, `4.5rem`, Alabaster, and `0.6` opacity.

## Cleanup

`RATE_LIMIT_RESTORED: YES`

No 429 occurred while the temporary multiplier was active. The host/IP multiplier was temporarily raised for the audit and was restored to the exact original absent state.
