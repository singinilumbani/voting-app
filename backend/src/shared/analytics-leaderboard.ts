export interface LeaderboardCandidateCount {
  id: string;
  name: string;
  publicId?: string | null;
  count: number;
}

export interface LeaderboardCandidateResult {
  candidateId: string;
  name: string;
  publicId: string | null;
  count: number;
  percentage: number;
  isLeader: boolean;
  isTie: boolean;
}

export function buildLeaderboardCandidates(
  candidates: readonly LeaderboardCandidateCount[],
  totalCategoryBallots: number
): LeaderboardCandidateResult[] {
  const topCount = Math.max(0, ...candidates.map((candidate) => candidate.count));
  const leaderCount = topCount > 0
    ? candidates.filter((candidate) => candidate.count === topCount).length
    : 0;
  return candidates.map((candidate) => ({
    candidateId: candidate.id,
    name: candidate.name,
    publicId: candidate.publicId ?? null,
    count: candidate.count,
    percentage: totalCategoryBallots === 0
      ? 0
      : Number(((candidate.count / totalCategoryBallots) * 100).toFixed(2)),
    isLeader: topCount > 0 && candidate.count === topCount,
    isTie: leaderCount >= 2 && topCount > 0 && candidate.count === topCount
  }));
}
