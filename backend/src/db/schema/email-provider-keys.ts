import { boolean, integer, pgTable, timestamp, varchar } from 'drizzle-orm/pg-core';
import { emailProviderEnum } from './enums.js';

export const emailProviderKeys = pgTable('email_provider_keys', {
  id: varchar('id', { length: 100 }).primaryKey(),
  provider: emailProviderEnum('provider').notNull(),
  dailyLimit: integer('daily_limit').notNull(),
  sentInWindow: integer('sent_in_window').notNull().default(0),
  windowStartedAt: timestamp('window_started_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  cooldownUntil: timestamp('cooldown_until', { withTimezone: true, mode: 'date' }),
  enabled: boolean('enabled').notNull().default(true)
});
