import { pgEnum } from 'drizzle-orm/pg-core';

export const accountTypeEnum = pgEnum('account_type', ['TEMPORARY', 'LONG_TERM']);
export const planEnum = pgEnum('plan', ['FREE', 'PAY_PER_USE', 'PREMIUM']);
export const stationModeEnum = pgEnum('station_mode', ['PUBLIC_POLL', 'CLOSED_VOTE']);
export const stationStatusEnum = pgEnum('station_status', [
  'DRAFT',
  'OPEN',
  'CLOSED',
  'ARCHIVED',
  'CANCELLED'
]);
export const dispatchStatusEnum = pgEnum('dispatch_status', [
  'NOT_SENT',
  'QUEUED',
  'SENT',
  'FAILED'
]);
export const emailJobKindEnum = pgEnum('email_job_kind', [
  'HOST',
  'INVITATION'
]);
export const emailJobStatusEnum = pgEnum('email_job_status', [
  'QUEUED',
  'SENDING',
  'SENT',
  'FAILED'
]);
export const emailProviderEnum = pgEnum('email_provider', [
  'BREVO',
  'RESEND',
  'MAILJET',
  'CONSOLE'
]);
export const resultsVisibilityEnum = pgEnum('results_visibility', ['IMMEDIATE', 'CONCEALED']);
export const activityEventEnum = pgEnum('activity_event', [
  'CANDIDATE_ADDED',
  'CANDIDATE_EDITED'
]);
export const paymentStatusEnum = pgEnum('payment_status', [
  'PENDING',
  'SUCCESS',
  'FAILED',
  'CANCELLED'
]);
