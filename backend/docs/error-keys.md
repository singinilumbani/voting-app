# Error key catalog

## Roster

- `errors.roster.locked`: the station is no longer DRAFT
- `errors.roster.notRestricted`: the operation was attempted on an Open station
- `errors.roster.limitReached`: the 2,500-member default or configured 50,000 ceiling would be exceeded
- `errors.roster.rate_limited`: import or manual-add host limit reached
- `errors.roster.validation`: manual or update row validation failed
- `errors.roster.duplicateExisting`: email already exists at the station
- `errors.roster.memberNotFound`: member is not owned by the station
- `errors.roster.createFailed`: member insert failed
- `errors.roster.notConfigured`: roster service unavailable
- `errors.roster.max_rows`: import exceeded 500 rows

## Email dispatcher

- `errors.email.payload_secret_missing`: `EMAIL_PAYLOAD_SECRET` is unavailable
- `errors.email.payload_invalid`: encrypted payload cannot be decrypted
- `errors.email.temporary`: provider reported a temporary error
- `errors.email.permanent`: provider permanently rejected the message or retries reached five

## Dispatch

- `errors.dispatch.closed`: resend or dispatch is attempted after CLOSED
- `errors.dispatch.notConfigured`: the token HMAC secret is unavailable
- `errors.dispatch.memberNotFound`: resend member was not found
- `errors.dispatch.tokenGenerationFailed`: token generation failed

## Restricted voting

- `errors.vote.invalidCredentials`: unknown email or wrong token
- `errors.vote.tokenLocked`: member is locked; params include `waitMinutes`
- `errors.vote.memberFlagged`: member reached ten wrong attempts
- `errors.vote.alreadyVoted`: the member already submitted

## Cloudinary

- `errors.cloudinary.not_configured`
- `errors.cloudinary.candidate_uuid_required`
- `errors.cloudinary.signing_failed`
- `errors.cloudinary.rename_failed`
- `errors.cloudinary.staging_prefix_invalid`
- `errors.cloudinary.staging_purge_failed`
- `errors.cloudinary.prefix_purge_failed`
- `errors.cloudinary.folder_purge_failed`
