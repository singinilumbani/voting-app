import { NotFoundError } from '../core/app-error.js';
import { buildLeaderboardCandidates } from '../shared/analytics-leaderboard.js';
import type {
  AnalyticsCategoryLeaderboard,
  AnalyticsRepositoryPort,
  AnalyticsSnapshot,
  AnalyticsSnapshotCache
} from './analytics.repository.js';
import { protectCsvCell } from '../shared/roster/index.js';

const CACHE_TTL_MS = 2_000;

export class AnalyticsService {
  constructor(
    private readonly repository: AnalyticsRepositoryPort,
    private readonly cache: AnalyticsSnapshotCache,
    private readonly now: () => Date = () => new Date()
  ) {}

  async snapshot(hostId: string, stationId: string): Promise<AnalyticsSnapshot> {
    const station = await this.repository.findOwnedStation(hostId, stationId);
    if (!station) throw new NotFoundError('errors.station.not_found');

    const now = this.now();
    const cached = this.cache.get(station.id, now.getTime());
    if (cached) return cached;

    const state =
      station.status === 'CLOSED' || station.status === 'ARCHIVED'
        ? 'FINAL'
        : station.status === 'OPEN' &&
            (!station.voteStartsAt || station.voteStartsAt.getTime() <= now.getTime())
          ? 'LIVE'
          : 'WAITING';

    const categories = await this.repository.listCategories(station.id);
    const candidates = await this.repository.listCandidates(station.id);
    const counts =
      state === 'WAITING'
        ? station.mode === 'CLOSED_VOTE'
          ? {
              ...(await this.repository.countClosedVoteBallots(station.id)),
              ballotsCast: 0
            }
          : {
              ballotsCast: 0,
              rosterSize: null,
              invitationCounts: null,
              possibleDuplicates: 0
            }
        : station.mode === 'CLOSED_VOTE'
          ? await this.repository.countClosedVoteBallots(station.id)
          : await this.repository.countPublicPollBallots(station.id);
    const voteRows =
      state === 'WAITING' ? [] : await this.repository.countVotesByCategory(station.id);

    const ballotsBySelection = new Map(
      voteRows.map((row) => [`${row.categoryId}:${row.candidateId ?? 'ABSTAIN'}`, row.count])
    );
    const categoryResults: AnalyticsCategoryLeaderboard[] = categories.map((category) => {
      const categoryCandidates = candidates.filter(
        (candidate) => candidate.categoryId === category.id
      );
      const candidateCounts = categoryCandidates.map(
        (candidate) => ballotsBySelection.get(`${category.id}:${candidate.id}`) ?? 0
      );
      const abstentions = ballotsBySelection.get(`${category.id}:ABSTAIN`) ?? 0;
      const totalCategoryBallots =
        candidateCounts.reduce((total, candidateCount) => total + candidateCount, 0) + abstentions;
      const leaderboard = buildLeaderboardCandidates(
        categoryCandidates.map((candidate, index) => ({
          id: candidate.id,
          name: candidate.name,
          publicId: candidate.cloudinaryPublicId,
          count: candidateCounts[index] ?? 0
        })),
        totalCategoryBallots
      );

      return {
        categoryId: category.id,
        title: category.title,
        abstentions,
        abstainCount: abstentions,
        abstainPercent: totalCategoryBallots === 0
          ? 0
          : Number(((abstentions / totalCategoryBallots) * 100).toFixed(2)),
        candidates: leaderboard.map((candidate) => ({
          candidateId: candidate.candidateId,
          name: candidate.name,
          publicId: candidate.publicId,
          count: candidate.count,
          percentage: candidate.percentage,
          isLeader: candidate.isLeader,
          isTie: candidate.isTie
        }))
      };
    });
    const abstentions = categoryResults.reduce((sum, category) => sum + category.abstentions, 0);
    const snapshot: AnalyticsSnapshot = {
      stationId: station.id,
      stationName: station.name,
      stationMode: station.mode,
      status: station.status,
      state,
      ballotsCast: counts.ballotsCast,
      rosterSize: counts.rosterSize,
      invitationCounts: counts.invitationCounts,
      turnoutPercent:
        counts.rosterSize === null
          ? null
          : counts.rosterSize === 0
            ? 0
            : Number(((counts.ballotsCast / counts.rosterSize) * 100).toFixed(2)),
      possibleDuplicates: counts.possibleDuplicates,
      timeRemainingSeconds:
        station.voteEndsAt === null
          ? null
          : Math.max(0, Math.ceil((station.voteEndsAt.getTime() - now.getTime()) / 1000)),
      categories: categoryResults,
      abstentions,
      lastUpdated: now.toISOString()
    };
    this.cache.set(station.id, snapshot, now.getTime());
    return snapshot;
  }

  async audit(hostId: string, stationId: string, limit = 500, before?: string) {
    await this.requireOwnedStation(hostId, stationId);
    const events = await this.repository.listAuditRows(
      stationId,
      Math.min(Math.max(1, limit), 500),
      before
    );
    const nextBefore = events.length > 0
      ? events[events.length - 1]?.votedAt.toISOString()
      : null;
    return {
      events: events.map((event) => ({
        voterId: event.voterId,
        checkedInAt: event.votedAt
      })),
      limit: Math.min(Math.max(1, limit), 500),
      nextBefore
    };
  }

  async exportCsv(hostId: string, stationId: string): Promise<string> {
    const snapshot = await this.snapshot(hostId, stationId);
    const rows: Array<Array<string | number | boolean>> = [
      ['category', 'candidate', 'votes', 'percentage', 'is_leader', 'is_tie'],
      ...snapshot.categories.flatMap((category) => [
        ...category.candidates.map((candidate) => [
          category.title,
          candidate.name,
          candidate.count,
          candidate.percentage,
          candidate.isLeader,
          candidate.isTie
        ]),
        [category.title, 'ABSTAIN', category.abstentions, '', false, false]
      ])
    ];
    return rows.map((row) => row.map((value) => csvCell(value)).join(',')).join('\r\n');
  }

  private async requireOwnedStation(hostId: string, stationId: string) {
    const station = await this.repository.findOwnedStation(hostId, stationId);
    if (!station) throw new NotFoundError('errors.station.not_found');
    return station;
  }
}

function csvCell(value: string | number | boolean): string {
  const text = typeof value === 'string' ? protectCsvCell(value) : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

export { CACHE_TTL_MS };
