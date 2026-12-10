import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar
} from 'drizzle-orm/pg-core';
import { pollingStations } from './polling-stations.js';
import { dispatchStatusEnum } from './enums.js';
import { HEX64_REGEX } from '@/shared/crypto/hash-formats.js';

// One ballot per voter is enforced by locking this row before checking/updating has_voted; voter_id is not a separate column.
export const registeredVoters = pgTable(
  'registered_voters',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    pollingStationId: uuid('polling_station_id')
      .notNull()
      .references(() => pollingStations.id),
    firstName: varchar('first_name', { length: 100 }).notNull(),
    lastName: varchar('last_name', { length: 100 }).notNull(),
    email: varchar('email', { length: 254 }).notNull(),
    votingTokenHash: text('voting_token_hash'),
    tokenDispatchedAt: timestamp('token_dispatched_at', { withTimezone: true, mode: 'date' }),
    dispatchStatus: dispatchStatusEnum('dispatch_status').notNull().default('NOT_SENT'),
    dispatchAttempts: integer('dispatch_attempts').notNull().default(0),
    lastDispatchError: text('last_dispatch_error'),
    flagReason: text('flag_reason'),
    failedLoginAttempts: integer('failed_login_attempts').notNull().default(0),
    lockedUntil: timestamp('locked_until', { withTimezone: true, mode: 'date' }),
    hasVoted: boolean('has_voted').notNull().default(false),
    votedAt: timestamp('voted_at', { withTimezone: true, mode: 'date' })
  },
  (table) => [
    uniqueIndex('registered_voters_station_email_unique').on(table.pollingStationId, table.email),
    index('registered_voters_station_token_hash_idx').on(
      table.pollingStationId,
      table.votingTokenHash
    ),
    index('registered_voters_station_dispatch_status_idx').on(
      table.pollingStationId,
      table.dispatchStatus
    ),
    index('registered_voters_station_voted_at_idx')
      .on(table.pollingStationId, table.votedAt)
      .where(sql`${table.hasVoted} = true AND ${table.votedAt} IS NOT NULL`),
    check(
      'registered_voters_token_hash_format_check',
      sql`${table.votingTokenHash} IS NULL OR ${table.votingTokenHash} ~ ${sql.raw(`'${HEX64_REGEX.source}'`)}`
    ),
    check(
      'registered_voters_voted_at_minute_precision_check',
      sql`${table.votedAt} IS NULL OR EXTRACT(SECOND FROM ${table.votedAt}) = 0`
    )
  ]
);
