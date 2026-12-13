import { describe, expect, it } from 'vitest';
import { buildLeaderboardCandidates } from './analytics-leaderboard.js';

describe('analytics leaderboard helper', () => {
  it('marks tied highest counts above zero', () => {
    const result = buildLeaderboardCandidates([
      { id: 'a', name: 'A', count: 5 },
      { id: 'b', name: 'B', count: 5 },
      { id: 'c', name: 'C', count: 1 }
    ], 11);
    expect(result.map((row) => [row.isLeader, row.isTie])).toEqual([
      [true, true],
      [true, true],
      [false, false]
    ]);
  });

  it('does not mark a zero-count tie', () => {
    const result = buildLeaderboardCandidates([
      { id: 'a', name: 'A', count: 0 },
      { id: 'b', name: 'B', count: 0 }
    ], 0);
    expect(result.every((row) => !row.isLeader && !row.isTie)).toBe(true);
  });

  it('sums candidate and abstain percentages to 100', () => {
    const candidates = buildLeaderboardCandidates([
      { id: 'a', name: 'A', count: 6 },
      { id: 'b', name: 'B', count: 2 }
    ], 10);
    const abstainPercent = 2 / 10 * 100;
    expect(candidates.reduce((sum, row) => sum + row.percentage, 0) + abstainPercent).toBe(100);
  });
});
