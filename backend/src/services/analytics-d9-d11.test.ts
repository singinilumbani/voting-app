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
});
