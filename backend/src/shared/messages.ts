export const MESSAGE_KEYS = Object.freeze({
  errors: Object.freeze({
    token: Object.freeze({
      invalidLength: 'errors.token.invalid_length',
      invalidCharacters: 'errors.token.invalid_characters'
    }),
    hostAuth: Object.freeze({
      accountConflict: 'errors.host_auth.account_conflict',
      usernameTaken: 'errors.host_auth.username_taken',
      emailTaken: 'errors.host_auth.email_taken',
      invalidCredentials: 'errors.host_auth.invalid_credentials',
      rateLimited: 'errors.host_auth.rate_limited',
      resetTokenInvalid: 'errors.host_auth.reset_token_invalid',
      verificationTokenInvalid: 'errors.host_auth.verification_token_invalid',
      tierDowngradeConfirmationRequired: 'errors.host_auth.tier_downgrade_confirmation_required',
      currentPasswordInvalid: 'errors.host_auth.current_password_invalid',
      accountDeletionConfirmationRequired: 'errors.host_auth.account_deletion_confirmation_required'
    }),
    vote: Object.freeze({
      invalidToken: 'errors.vote.invalid_token',
      invalidCredentials: 'errors.vote.invalidCredentials',
      alreadyVoted: 'errors.vote.alreadyVoted',
      memberFlagged: 'errors.vote.memberFlagged',
      tokenLocked: 'errors.vote.tokenLocked',
      notApproved: 'errors.vote.not_approved',
      sessionInvalid: 'errors.vote.session_invalid',
      sessionExpired: 'errors.vote.session_expired',
      partialBallot: 'errors.vote.partial_ballot',
      invalidSelection: 'errors.vote.invalid_selection',
      abstainNotAllowed: 'errors.vote.abstain_not_allowed',
      duplicateDevice: 'errors.vote.duplicate_device',
      capacityReached: 'errors.vote.capacity_reached',
      rateLimited: 'errors.vote.rate_limited',
      resultsNotAvailable: 'errors.vote.results_not_available',
      resultsAccessRequired: 'errors.vote.results_access_required',
      notOpen: 'errors.vote.not_open',
      wrongMode: 'errors.vote.wrong_mode',
      notConfigured: 'errors.vote.not_configured'
    }),
    roster: Object.freeze({
      locked: 'errors.roster.locked',
      notRestricted: 'errors.roster.notRestricted',
      limitReached: 'errors.roster.limitReached',
      rateLimited: 'errors.roster.rate_limited',
      validation: 'errors.roster.validation',
      duplicateExisting: 'errors.roster.duplicateExisting',
      memberNotFound: 'errors.roster.memberNotFound',
      createFailed: 'errors.roster.createFailed',
      notConfigured: 'errors.roster.notConfigured',
      maxRows: 'errors.roster.max_rows'
    }),
    email: Object.freeze({
      payloadSecretMissing: 'errors.email.payload_secret_missing',
      payloadInvalid: 'errors.email.payload_invalid',
      temporary: 'errors.email.temporary',
      permanent: 'errors.email.permanent'
    }),
    dispatch: Object.freeze({
      closed: 'errors.dispatch.closed',
      notConfigured: 'errors.dispatch.notConfigured',
      memberNotFound: 'errors.dispatch.memberNotFound',
      tokenGenerationFailed: 'errors.dispatch.tokenGenerationFailed'
    }),
    analytics: Object.freeze({
      notConfigured: 'errors.analytics.not_configured'
    }),
    request: Object.freeze({
      bodyTooLarge: 'errors.request.body_too_large',
      bodyInvalid: 'errors.request.body_invalid',
      timeout: 'errors.request.timeout'
    }),
    cloudinary: Object.freeze({
      notConfigured: 'errors.cloudinary.not_configured',
      candidateUuidRequired: 'errors.cloudinary.candidate_uuid_required',
      signingFailed: 'errors.cloudinary.signing_failed',
      renameFailed: 'errors.cloudinary.rename_failed',
      stagingPrefixInvalid: 'errors.cloudinary.staging_prefix_invalid',
      stagingPurgeFailed: 'errors.cloudinary.staging_purge_failed',
      prefixPurgeFailed: 'errors.cloudinary.prefix_purge_failed',
      folderPurgeFailed: 'errors.cloudinary.folder_purge_failed'
    }),
    validation: 'errors.validation'
  }),
  status: Object.freeze({
    station: Object.freeze({
      draft: 'status.station.draft',
      open: 'status.station.open',
      closed: 'status.station.closed',
      archived: 'status.station.archived',
      cancelled: 'status.station.cancelled'
    }),
    hostAuth: Object.freeze({
      passwordResetIfExists: 'status.host_auth.password_reset_if_exists',
      passwordReset: 'status.host_auth.password_reset',
      emailVerified: 'status.host_auth.email_verified',
      passwordChanged: 'status.host_auth.password_changed'
    }),
    vote: Object.freeze({
      submitted: 'status.vote.submitted'
    })
  })
});

export type MessageKey =
  | (typeof MESSAGE_KEYS.errors.token)[keyof typeof MESSAGE_KEYS.errors.token]
  | typeof MESSAGE_KEYS.errors.validation
  | (typeof MESSAGE_KEYS.errors.hostAuth)[keyof typeof MESSAGE_KEYS.errors.hostAuth]
  | (typeof MESSAGE_KEYS.errors.vote)[keyof typeof MESSAGE_KEYS.errors.vote]
  | (typeof MESSAGE_KEYS.errors.roster)[keyof typeof MESSAGE_KEYS.errors.roster]
  | (typeof MESSAGE_KEYS.errors.email)[keyof typeof MESSAGE_KEYS.errors.email]
  | (typeof MESSAGE_KEYS.errors.dispatch)[keyof typeof MESSAGE_KEYS.errors.dispatch]
  | (typeof MESSAGE_KEYS.errors.analytics)[keyof typeof MESSAGE_KEYS.errors.analytics]
  | (typeof MESSAGE_KEYS.errors.request)[keyof typeof MESSAGE_KEYS.errors.request]
  | (typeof MESSAGE_KEYS.errors.cloudinary)[keyof typeof MESSAGE_KEYS.errors.cloudinary]
  | (typeof MESSAGE_KEYS.status.station)[keyof typeof MESSAGE_KEYS.status.station]
  | (typeof MESSAGE_KEYS.status.hostAuth)[keyof typeof MESSAGE_KEYS.status.hostAuth]
  | (typeof MESSAGE_KEYS.status.vote)[keyof typeof MESSAGE_KEYS.status.vote];
