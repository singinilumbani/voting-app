import { describe, expect, it } from 'vitest';
import { InMemoryRateLimiter } from './rate-limiter.js';
import { RosterService } from './roster.service.js';
import type { RosterRepository } from '../repositories/roster.repository.js';

function makeRepository(overrides: Record<string, unknown> = {}) {
  const members: Array<Record<string, unknown>> = [];
  const repository = {
    findOwnedStation: async (_hostId: string, stationId: string) => ({
      id: stationId,
      hostId: 'host',
      mode: 'CLOSED_VOTE',
      status: 'DRAFT'
    }),
    count: async () => members.length,
    findByEmail: async (stationId: string, email: string) =>
      members.find((member) => member.pollingStationId === stationId && member.email === email),
    findById: async (stationId: string, memberId: string) =>
      members.find((member) => member.pollingStationId === stationId && member.id === memberId),
    create: async (values: Record<string, unknown>) => {
      const member = { id: `member-${members.length + 1}`, hasVoted: false, ...values };
      members.push(member);
      return member;
    },
    createMany: async (values: Array<Record<string, unknown>>) => {
      const created = values.map((value, index) => ({
        id: `member-${members.length + index + 1}`,
        hasVoted: false,
        ...value
      }));
      members.push(...created);
      return created;
    },
    update: async (memberId: string, values: Record<string, unknown>) => {
      const member = members.find((item) => item.id === memberId);
      if (!member) return undefined;
      Object.assign(member, values);
      return member;
    },
    delete: async (memberId: string) => {
      const index = members.findIndex((item) => item.id === memberId);
      if (index >= 0) members.splice(index, 1);
      return [];
    },
    listAllForCsv: async () => members,
    withTransaction: async <T>(operation: (repository: RosterRepository) => Promise<T>) =>
      operation(repository as unknown as RosterRepository),
    list: async () => ({ members: [], counts: {} }),
    ...overrides
  };
  return { repository: repository as unknown as RosterRepository, members };
}

function makeService(repository: RosterRepository, max = 2500) {
  return new RosterService(repository, {
    config: { rosterMaxMembers: max },
    importRateLimiter: new InMemoryRateLimiter(20, 60 * 60 * 1000),
    manualRateLimiter: new InMemoryRateLimiter(120, 60 * 60 * 1000)
  });
}

describe('RosterService', () => {
  it('returns pagination fields and filtered counts for empty and multi-page lists', async () => {
    const { repository } = makeRepository({
      list: async (
        _stationId: string,
        _search: string,
        _dispatchStatus: string | undefined,
        _hasVoted: boolean | undefined,
        page: number,
        pageSize: number
      ) => ({
        members: [],
        counts: { total: 3, notSent: 1, queued: 1, sent: 1, failed: 0, voted: 1 },
        total: 3,
        page,
        pageSize
      })
    });
    const result = await makeService(repository).list('host', 'station', {
      search: '',
      page: 2,
      pageSize: 50
    });
    expect(result).toMatchObject({
      total: 3,
      page: 2,
      pageSize: 50,
      counts: {
        total: 3,
        notSent: 1,
        queued: 1,
        sent: 1,
        failed: 0,
        voted: 1
      }
    });
    expect(result.members).toEqual([]);

    const single = await makeService(repository).list('host', 'station', {
      search: 'Mary',
      page: 1,
      pageSize: 200
    });
    expect(single.pageSize).toBe(200);
    expect(single.page).toBe(1);
  });
  it('strips formula prefixes during import, add and edit', async () => {
    const { repository, members } = makeRepository();
    const service = makeService(repository);

    const imported = await service.import('host', 'station', [
      { firstName: '=SUM(1,1)', lastName: '++Phiri', email: 'formula@example.com' },
      { firstName: '===', lastName: 'Banda', email: 'missing@example.com' }
    ]);
    expect(imported.stored).toBe(1);
    expect(imported.invalid).toEqual([
      { index: 1, errors: ['MISSING_FIRST_NAME'] }
    ]);
    expect(members[0]?.firstName).toBe('SUM(1,1)');
    expect(members[0]?.lastName).toBe('Phiri');

    const added = await service.add('host', 'station', {
      firstName: '\t@evil',
      lastName: '-Banda',
      email: 'manual@example.com'
    });
    expect(added.firstName).toBe('evil');
    expect(added.lastName).toBe('Banda');

    const updated = await service.update('host', 'station', String(added.id), {
      firstName: '++=cmd',
      lastName: '@Zulu',
      email: 'manual@example.com'
    });
    expect(updated.firstName).toBe('cmd');
    expect(updated.lastName).toBe('Zulu');
  });

  it('performs a partial import and rejects duplicate batch and existing emails', async () => {
    const { repository, members } = makeRepository();
    const service = makeService(repository);
    const result = await service.import('host', 'station', [
      { firstName: ' Mary ', lastName: ' Phiri ', email: 'MARY@Example.com' },
      { firstName: 'Mary', lastName: 'Phiri', email: 'mary@example.com' },
      { firstName: 'Bad', lastName: 'Row', email: 'invalid' }
    ]);
    expect(result.stored).toBe(1);
    expect(result.invalid).toHaveLength(2);
    expect(members).toHaveLength(1);
  });

  it('reports existing email duplicates without overwriting', async () => {
    const { repository, members } = makeRepository({
      findByEmail: async () => ({ id: 'existing', email: 'voter@example.com' })
    });
    members.push({ id: 'existing', pollingStationId: 'station', email: 'voter@example.com' });
    const service = makeService(repository);
    const result = await service.import('host', 'station', [
      { firstName: 'A', lastName: 'B', email: 'voter@example.com' }
    ]);
    expect(result.stored).toBe(0);
    expect(result.invalid[0]?.errors).toEqual(['DUPLICATE_EXISTING']);
  });

  it.each(['OPEN', 'CLOSED', 'ARCHIVED', 'CANCELLED'])(
    'locks roster writes in status %s',
    async (status) => {
      const { repository } = makeRepository({
        findOwnedStation: async (_hostId: string, stationId: string) => ({
          id: stationId,
          hostId: 'host',
          mode: 'CLOSED_VOTE',
          status
        })
      });
      await expect(
        makeService(repository).add('host', 'station', {
          firstName: 'A',
          lastName: 'B',
          email: 'a@example.com'
        })
      ).rejects.toMatchObject({ key: 'errors.roster.locked', statusCode: 403 });
    }
  );

  it('rejects roster operations on Open stations', async () => {
    const { repository } = makeRepository({
      findOwnedStation: async (_hostId: string, stationId: string) => ({
        id: stationId,
        hostId: 'host',
        mode: 'PUBLIC_POLL',
        status: 'DRAFT'
      })
    });
    await expect(makeService(repository).list('host', 'station', { page: 1, pageSize: 25 }))
      .rejects.toMatchObject({ key: 'errors.roster.notRestricted', statusCode: 409 });
  });

  it('enforces roster size limit', async () => {
    const { repository } = makeRepository();
    await expect(
      makeService(repository, 1).import('host', 'station', [
        { firstName: 'A', lastName: 'B', email: 'a@example.com' },
        { firstName: 'C', lastName: 'D', email: 'c@example.com' }
      ])
    ).rejects.toMatchObject({ key: 'errors.roster.limitReached', statusCode: 409 });
  });

  it('does not expose formula values in CSV output', async () => {
    const { repository, members } = makeRepository();
    members.push({
      id: 'member',
      pollingStationId: 'station',
      firstName: "=cmd|' /C calc'!A0",
      lastName: 'B',
      email: '=attacker@example.com',
      dispatchStatus: 'NOT_SENT',
      hasVoted: false
    });
    const csv = await makeService(repository).exportCsv('host', 'station');
    expect(csv).not.toContain('=cmd');
    expect(csv).not.toContain('=attacker');
    expect(csv).toContain('cmd');
    expect(csv).toContain('attacker');
  });
});
