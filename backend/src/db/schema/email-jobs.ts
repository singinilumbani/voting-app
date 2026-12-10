import { integer, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { emailJobKindEnum, emailJobStatusEnum } from './enums.js';

export const emailJobs = pgTable('email_jobs', {
  id: uuid('id').defaultRandom().primaryKey(),
  stationId: uuid('station_id'),
  kind: emailJobKindEnum('kind').notNull(),
  recipientReference: varchar('recipient_reference', { length: 320 }).notNull(),
  templateKey: varchar('template_key', { length: 100 }).notNull(),
  encryptedPayload: text('encrypted_payload'),
  priority: integer('priority').notNull().default(1),
  status: emailJobStatusEnum('status').notNull().default('QUEUED'),
  attempts: integer('attempts').notNull().default(0),
  nextAttemptAt: timestamp('next_attempt_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  lastError: varchar('last_error', { length: 100 }),
  leaseUntil: timestamp('lease_until', { withTimezone: true, mode: 'date' }),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow()
});
