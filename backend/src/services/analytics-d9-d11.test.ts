import { describe, expect, it } from 'vitest';
import { AnalyticsService } from './analytics.service.js';
import type {
  AnalyticsRepositoryPort,
  AnalyticsSnapshotCache
} from './analytics.repository.js';

class MemoryCache implements AnalyticsSnapshotCache {
  get = () => undefined;
  set = () => undefined;
}

describe('D11 Restricted analytics', () => {
  it('uses roster size for turnout and includes invitation counts', async () => {
    const station = {
      id: 'station-1',
      hostId: 'host-1',
      name: 'Election',
      mode: 'CLOSED_VOTE' as const,
      status: 'OPEN' as const,
      voteStartsAt: new Date(Date.now() - 1000),
      voteEndsAt: new Date(Date.now() + 60_000)
    };
    const repository = {
      findOwnedStation: async () => station,
      countClosedVoteBallots: async () => ({
        ballotsCast: 4,
        rosterSize: 8,
        invitationCounts: { sent: 5, queued: 2, failed: 1, notSent: 0 },
        possibleDuplicates: 0
      }),
      listCategories: async () => [],
      listCandidates: async () => [],
      countVotesByCategory: async () => []
    } as unknown as AnalyticsRepositoryPort;
    const service = new AnalyticsService(repository, new MemoryCache());
    const snapshot = await service.snapshot('host-1', 'station-1');
    expect(snapshot.rosterSize).toBe(8);
    expect(snapshot.turnoutPercent).toBe(50);
    expect(snapshot.invitationCounts).toEqual({
      sent: 5,
      queued: 2,
      failed: 1,
      notSent: 0
    });
  });

  it('uses 0 turnout when a Restricted roster is empty', async () => {
    const station = {
      id: 'station-empty',
      hostId: 'host-1',
      name: 'Empty Election',
      mode: 'CLOSED_VOTE' as const,
      status: 'OPEN' as const,
      voteStartsAt: new Date(Date.now() - 1000),
      voteEndsAt: new Date(Date.now() + 60_000)
    };
    const repository = {
      findOwnedStation: async () => station,
      countClosedVoteBallots: async () => ({
        ballotsCast: 0,
        rosterSize: 0,
        invitationCounts: { sent: 0, queued: 0, failed: 0, notSent: 0 },
        possibleDuplicates: 0
      }),
      listCategories: async () => [
        { id: 'category-1', pollingStationId: station.id, title: 'Chair', displayOrder: 0 }
      ],
      listCandidates: async () => [
        { id: 'candidate-1', categoryId: 'category-1', name: 'A', cloudinaryPublicId: null }
      ],
      countVotesByCategory: async () => []
    } as unknown as AnalyticsRepositoryPort;
    const service = new AnalyticsService(repository, new MemoryCache());
    const snapshot = await service.snapshot('host-1', station.id);
    expect(snapshot.rosterSize).toBe(0);
    expect(snapshot.turnoutPercent).toBe(0);
    expect(snapshot.invitationCounts).toEqual({
      sent: 0,
      queued: 0,
      failed: 0,
      notSent: 0
    });
    expect(snapshot.categories[0]?.abstainCount).toBe(0);
    expect(snapshot.categories[0]?.abstainPercent).toBe(0);
    expect(snapshot.categories[0]?.candidates[0]).toMatchObject({
      isLeader: false,
      isTie: false
    });
  });
});

describe('D11 Open analytics', () => {
  it('returns null Restricted-only fields and numeric Open counters', async () => {
    const station = {
      id: 'station-open',
      hostId: 'host-1',
      name: 'Open Poll',
      mode: 'PUBLIC_POLL' as const,
      status: 'OPEN' as const,
      voteStartsAt: new Date(Date.now() - 1000),
      voteEndsAt: new Date(Date.now() + 60_000)
    };
    const repository = {
      findOwnedStation: async () => station,
      countPublicPollBallots: async () => ({
        ballotsCast: 7,
        rosterSize: null,
        invitationCounts: null,
        possibleDuplicates: 2
      }),
      listCategories: async () => [
        { id: 'category-1', pollingStationId: station.id, title: 'Choice', displayOrder: 0 }
      ],
      listCandidates: async () => [
        { id: 'candidate-1', categoryId: 'category-1', name: 'A', cloudinaryPublicId: null },
        { id: 'candidate-2', categoryId: 'category-1', name: 'B', cloudinaryPublicId: null }
      ],
      countVotesByCategory: async () => [
        { categoryId: 'category-1', candidateId: 'candidate-1', count: 3 },
        { categoryId: 'category-1', candidateId: 'candidate-2', count: 3 },
        { categoryId: 'category-1', candidateId: null, count: 1 }
      ]
    } as unknown as AnalyticsRepositoryPort;
    const service = new AnalyticsService(repository, new MemoryCache());
    const snapshot = await service.snapshot('host-1', station.id);

    expect(snapshot.rosterSize).toBeNull();
    expect(snapshot.turnoutPercent).toBeNull();
    expect(snapshot.invitationCounts).toBeNull();
    expect(snapshot.ballotsCast).toBe(7);
    expect(typeof snapshot.ballotsCast).toBe('number');
    expect(snapshot.possibleDuplicates).toBe(2);
    expect(typeof snapshot.possibleDuplicates).toBe('number');
    expect(snapshot.timeRemainingSeconds).toEqual(expect.any(Number));
    if (snapshot.timeRemainingSeconds !== null) {
      expect(Number.isNaN(snapshot.timeRemainingSeconds)).toBe(false);
    }
    expect(snapshot.categories[0]?.abstainCount).toBe(1);
    expect(snapshot.categories[0]?.abstainPercent).toBe(14.29);
    for (const candidate of snapshot.categories[0]?.candidates ?? []) {
      expect(candidate.isLeader).toBe(true);
      expect(candidate.isTie).toBe(true);
    }
  });
});

describe('analytics audit', () => {
  it('returns station-wide check-in pages without changing cast-vote ballot grouping', async () => {
    const votedAt = new Date('2026-12-17T10:00:00.000Z');
    const station = {
      id: 'station-1',
      hostId: 'host-1',
      name: 'Election',
      mode: 'CLOSED_VOTE' as const,
      status: 'OPEN' as const,
      voteStartsAt: new Date('2026-12-17T09:00:00.000Z'),
      voteEndsAt: new Date('2026-12-17T12:00:00.000Z')
    };
    const repository = {
      findOwnedStation: async () => station,
      listAuditRows: async (_stationId: string, limit: number, before?: string) => {
        expect(limit).toBe(500);
        expect(before).toBeUndefined();
        return [{ voterId: 'member-1', votedAt }];
      }
    } as unknown as AnalyticsRepositoryPort;
    const service = new AnalyticsService(repository, new MemoryCache(), () =>
      new Date('2026-12-17T10:30:00.000Z')
    );

    const result = await service.audit('host-1', 'station-1');
    expect(result).toEqual({
      events: [{ voterId: 'member-1', checkedInAt: votedAt }],
      limit: 500,
      nextBefore: '2026-12-17T10:00:00.000Z'
    });
  });

  describe('analytics CSV formula protection', () => {
    it('neutralizes formula prefixes in station, category and candidate text', async () => {
      const station = {
        id: 'station-open',
        hostId: 'host-1',
        name: '=Election',
        mode: 'PUBLIC_POLL' as const,
        status: 'OPEN' as const,
        voteStartsAt: new Date(Date.now() - 1000),
        voteEndsAt: new Date(Date.now() + 60_000)
      };
      const repository = {
        findOwnedStation: async () => station,
        countPublicPollBallots: async () => ({
          ballotsCast: 1,
          rosterSize: null,
          invitationCounts: null,
          possibleDuplicates: 0
        }),
        listCategories: async () => [
          { id: 'category-1', pollingStationId: station.id, title: '+Choice, One', displayOrder: 0 }
        ],
        listCandidates: async () => [
          { id: 'candidate-1', categoryId: 'category-1', name: '@Candidate "One"', cloudinaryPublicId: null }
        ],
        countVotesByCategory: async () => [
          { categoryId: 'category-1', candidateId: 'candidate-1', count: 1 }
        ]
      } as unknown as AnalyticsRepositoryPort;
      const csv = await new AnalyticsService(repository, new MemoryCache()).exportCsv(
        'host-1',
        station.id
      );
      expect(csv).not.toContain('=Election');
      expect(csv).not.toContain('+Choice');
      expect(csv).not.toContain('@Candidate');
      expect(csv).toContain('Choice, One');
      expect(csv).toContain('Candidate ""One""');
    });
  });
});
