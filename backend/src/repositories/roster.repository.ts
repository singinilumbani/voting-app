import { and, asc, count, eq, ilike, or, sql } from 'drizzle-orm';
import { BaseRepository } from '../db/base.repository.js';
import type { DbClient, DatabaseExecutor } from '../db/client.js';
import { pollingStations, registeredVoters } from '../db/schema/index.js';
import type { DispatchStatus } from '../services/roster.service.js';

export class RosterRepository extends BaseRepository {
  private constructor(
    db: DatabaseExecutor,
    private readonly transaction: DbClient['withTransaction']
  ) {
    super(db);
  }

  static fromClient(client: DbClient): RosterRepository {
    return new RosterRepository(client.db, client.withTransaction);
  }

  withTransaction<T>(operation: (repository: RosterRepository) => Promise<T>): Promise<T> {
    return this.transaction((transaction) =>
      operation(new RosterRepository(transaction, this.transaction))
    );
  }

  findOwnedStation(hostId: string, stationId: string) {
    return this.first(
      this.db
        .select()
        .from(pollingStations)
        .where(and(eq(pollingStations.id, stationId), eq(pollingStations.hostId, hostId)))
        .limit(1)
    );
  }

  count(stationId: string) {
    return this.first(
      this.db
        .select({ value: count() })
        .from(registeredVoters)
        .where(eq(registeredVoters.pollingStationId, stationId))
    ).then((row) => row?.value ?? 0);
  }

  findByEmail(stationId: string, email: string) {
    return this.first(
      this.db
        .select()
        .from(registeredVoters)
        .where(
          and(eq(registeredVoters.pollingStationId, stationId), eq(registeredVoters.email, email))
        )
        .limit(1)
    );
  }

  findById(stationId: string, memberId: string) {
    return this.first(
      this.db
        .select()
        .from(registeredVoters)
        .where(
          and(
            eq(registeredVoters.pollingStationId, stationId),
            eq(registeredVoters.id, memberId)
          )
        )
        .limit(1)
    );
  }

  create(values: typeof registeredVoters.$inferInsert) {
    return this.first(this.db.insert(registeredVoters).values(values).returning());
  }

  createMany(values: Array<typeof registeredVoters.$inferInsert>) {
    if (values.length === 0) return Promise.resolve([]);
    return this.db.insert(registeredVoters).values(values).returning();
  }

  update(memberId: string, values: Partial<typeof registeredVoters.$inferInsert>) {
    return this.first(
      this.db
        .update(registeredVoters)
        .set(values)
        .where(eq(registeredVoters.id, memberId))
        .returning()
    );
  }

  updateDispatchIf(
    memberId: string,
    statuses: Array<'NOT_SENT' | 'QUEUED' | 'SENT' | 'FAILED'>,
    values: Partial<typeof registeredVoters.$inferInsert>
  ) {
    return this.first(
      this.db
        .update(registeredVoters)
        .set(values)
        .where(
          and(
            eq(registeredVoters.id, memberId),
            or(...statuses.map((status) => eq(registeredVoters.dispatchStatus, status)))
          )
        )
        .returning()
    );
  }

  delete(memberId: string) {
    return this.db.delete(registeredVoters).where(eq(registeredVoters.id, memberId)).returning();
  }

  async list(
    stationId: string,
    search: string,
    dispatchStatus: DispatchStatus | undefined,
    hasVoted: boolean | undefined,
    page: number,
    pageSize: number
  ) {
    const term = search.trim();
    const where = [
      eq(registeredVoters.pollingStationId, stationId),
      term
        ? or(
            ilike(registeredVoters.firstName, `%${term}%`),
            ilike(registeredVoters.lastName, `%${term}%`),
            ilike(registeredVoters.email, `%${term}%`)
          )
        : undefined,
      dispatchStatus ? eq(registeredVoters.dispatchStatus, dispatchStatus) : undefined,
      hasVoted === undefined ? undefined : eq(registeredVoters.hasVoted, hasVoted)
    ].filter((item): item is NonNullable<typeof item> => item !== undefined);

    const [members, totals, filteredTotals] = await Promise.all([
      this.db
        .select()
        .from(registeredVoters)
        .where(and(...where))
        .orderBy(asc(registeredVoters.email), asc(registeredVoters.id))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      this.db
        .select({
          total: count(),
          notSent: sql<number>`count(*) filter (where ${registeredVoters.dispatchStatus} = 'NOT_SENT')::int`,
          queued: sql<number>`count(*) filter (where ${registeredVoters.dispatchStatus} = 'QUEUED')::int`,
          sent: sql<number>`count(*) filter (where ${registeredVoters.dispatchStatus} = 'SENT')::int`,
          failed: sql<number>`count(*) filter (where ${registeredVoters.dispatchStatus} = 'FAILED')::int`,
          voted: sql<number>`count(*) filter (where ${registeredVoters.hasVoted})::int`
        })
        .from(registeredVoters)
        .where(eq(registeredVoters.pollingStationId, stationId)),
      this.db
        .select({ total: count() })
        .from(registeredVoters)
        .where(and(...where))
        .then((rows) => rows[0]?.total ?? 0)
    ]);

    const counts = totals[0] ?? {
      total: 0,
      notSent: 0,
      queued: 0,
      sent: 0,
      failed: 0,
      voted: 0
    };
    counts.total = filteredTotals;
    return {
      members,
      counts,
      total: counts.total,
      page,
      pageSize
    };
  }

  listAllForCsv(stationId: string) {
    return this.db
      .select()
      .from(registeredVoters)
      .where(eq(registeredVoters.pollingStationId, stationId))
      .orderBy(asc(registeredVoters.email), asc(registeredVoters.id));
  }

  listDispatchable(stationId: string) {
    return this.db
      .select()
      .from(registeredVoters)
      .where(
        and(
          eq(registeredVoters.pollingStationId, stationId),
          or(
            eq(registeredVoters.dispatchStatus, 'NOT_SENT'),
            eq(registeredVoters.dispatchStatus, 'FAILED')
          )
        )
      )
      .orderBy(asc(registeredVoters.email), asc(registeredVoters.id));
  }

  dispatchCount(stationId: string) {
    return this.first(
      this.db
        .select({
          notSent: sql<number>`count(*) filter (where ${registeredVoters.dispatchStatus} = 'NOT_SENT')::int`,
          queued: sql<number>`count(*) filter (where ${registeredVoters.dispatchStatus} = 'QUEUED')::int`,
          sent: sql<number>`count(*) filter (where ${registeredVoters.dispatchStatus} = 'SENT')::int`,
          failed: sql<number>`count(*) filter (where ${registeredVoters.dispatchStatus} = 'FAILED')::int`
        })
        .from(registeredVoters)
        .where(eq(registeredVoters.pollingStationId, stationId))
    ).then((row) => row ?? { notSent: 0, queued: 0, sent: 0, failed: 0 });
  }

  countUnsents(stationId: string) {
    return this.first(
      this.db
        .select({
          count: sql<number>`count(*) filter (where ${registeredVoters.dispatchStatus} IN ('NOT_SENT','QUEUED','FAILED'))::int`
        })
        .from(registeredVoters)
        .where(eq(registeredVoters.pollingStationId, stationId))
    ).then((row) => row?.count ?? 0);
  }
}
