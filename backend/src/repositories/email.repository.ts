import { and, asc, eq, isNull, lte, or } from 'drizzle-orm';
import { BaseRepository } from '../db/base.repository.js';
import type { DbClient, DatabaseExecutor } from '../db/client.js';
import { emailJobs, emailProviderKeys, registeredVoters } from '../db/schema/index.js';

export class EmailRepository extends BaseRepository {
  private constructor(
    db: DatabaseExecutor,
    private readonly transaction: DbClient['withTransaction']
  ) {
    super(db);
  }

  static fromClient(client: DbClient): EmailRepository {
    return new EmailRepository(client.db, client.withTransaction);
  }

  async enqueue(values: typeof emailJobs.$inferInsert) {
    return this.first(this.db.insert(emailJobs).values(values).returning());
  }

  async syncKeys(keys: Array<typeof emailProviderKeys.$inferInsert>) {
    for (const key of keys) {
      await this.db
        .insert(emailProviderKeys)
        .values(key)
        .onConflictDoUpdate({
          target: emailProviderKeys.id,
          set: { provider: key.provider, dailyLimit: key.dailyLimit, enabled: true }
        });
    }
  }

  async claimJobs(now: Date, batchSize: number) {
    return this.db
      .select()
      .from(emailJobs)
      .where(
        and(
          or(eq(emailJobs.status, 'QUEUED'), eq(emailJobs.status, 'SENDING')),
          lte(emailJobs.nextAttemptAt, now),
          or(isNull(emailJobs.leaseUntil), lte(emailJobs.leaseUntil, now))
        )
      )
      .orderBy(asc(emailJobs.priority), asc(emailJobs.createdAt))
      .limit(batchSize);
  }

  async claimJob(id: string, now: Date, leaseUntil: Date) {
    return this.first(
      this.db
        .update(emailJobs)
        .set({ status: 'SENDING', leaseUntil })
        .where(and(eq(emailJobs.id, id), or(eq(emailJobs.status, 'QUEUED'), eq(emailJobs.status, 'SENDING')), or(isNull(emailJobs.leaseUntil), lte(emailJobs.leaseUntil, now))))
        .returning()
    );
  }

  listKeys() {
    return this.db.select().from(emailProviderKeys).orderBy(asc(emailProviderKeys.id));
  }

  async markKeyCooldown(id: string, until: Date) {
    await this.db.update(emailProviderKeys).set({ cooldownUntil: until }).where(eq(emailProviderKeys.id, id));
  }

  async incrementKey(id: string, now: Date) {
    const [key] = await this.db.select().from(emailProviderKeys).where(eq(emailProviderKeys.id, id)).limit(1);
    if (!key) return;
    const midnight = new Date(now);
    midnight.setUTCHours(24, 0, 0, 0);
    const reset =
      !key.windowStartedAt ||
      key.windowStartedAt.getTime() >= midnight.getTime() ||
      now.getTime() - key.windowStartedAt.getTime() >= 24 * 60 * 60 * 1000;
    await this.db
      .update(emailProviderKeys)
      .set(reset
        ? { sentInWindow: 1, windowStartedAt: now }
        : { sentInWindow: key.sentInWindow + 1 })
      .where(eq(emailProviderKeys.id, id));
  }

  async sent(jobId: string) {
    await this.db
      .update(emailJobs)
      .set({ status: 'SENT', encryptedPayload: null, leaseUntil: null, lastError: null })
      .where(eq(emailJobs.id, jobId));
  }

  async sentInvitation(memberId: string, sentAt: Date) {
    await this.db
      .update(registeredVoters)
      .set({ dispatchStatus: 'SENT', tokenDispatchedAt: sentAt })
      .where(eq(registeredVoters.id, memberId));
  }

  async failedInvitation(memberId: string, messageKey: string) {
    await this.db
      .update(registeredVoters)
      .set({ dispatchStatus: 'FAILED', lastDispatchError: messageKey })
      .where(eq(registeredVoters.id, memberId));
  }

  async temporaryFailure(jobId: string, attempts: number, nextAttemptAt: Date, messageKey: string) {
    await this.db
      .update(emailJobs)
      .set({ status: 'QUEUED', attempts, nextAttemptAt, lastError: messageKey, leaseUntil: null })
      .where(eq(emailJobs.id, jobId));
  }

  async permanentFailure(jobId: string, attempts: number, messageKey: string) {
    await this.db
      .update(emailJobs)
      .set({ status: 'FAILED', attempts, encryptedPayload: null, leaseUntil: null, lastError: messageKey })
      .where(eq(emailJobs.id, jobId));
  }
}
