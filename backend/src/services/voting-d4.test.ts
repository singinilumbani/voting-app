import { describe, expect, it } from 'vitest';
import { VotingService } from './voting.service.js';
import type { VotingRepositoryPort } from './voting.repository.js';
import { InMemoryRateLimiter } from './rate-limiter.js';
import { generateVoterToken, hashToken, normalizeTokenInput } from '../shared/token/token.js';

describe('Restricted voting D4/D5', () => {
  it('rounds waitMinutes up to a whole minute', () => {
    const remainingMs = 30_001;
    const waitMinutes = Math.max(1, Math.ceil(remainingMs / 60_000));
    expect(waitMinutes).toBe(1);
  });
  it('returns the same invalid-credentials error for unknown email and wrong token', async () => {
    const station = {
      id: 'station-1',
      publicId: 'public-1',
      name: 'Election',
      mode: 'CLOSED_VOTE' as const,
      status: 'OPEN' as const,
      voteStartsAt: new Date(Date.now() - 1000),
      voteEndsAt: new Date(Date.now() + 60_000),
      resultsVisibility: 'CONCEALED' as const
    };
    const repository = {
      findStation: async () => station,
      findVoterByEmail: async () => undefined
    } as unknown as VotingRepositoryPort;
    const service = new VotingService(repository, {
      config: {
        tokenHmacSecret: 'voting-secret-at-least-32-characters',
        sessionSecret: 'session-secret-at-least-32-characters',
        publicPollBallotCeiling: 2500
      },
      ipRateLimiter: new InMemoryRateLimiter(100, 60_000),
      now: () => new Date()
    });

    await expect(service.enter('public-1', 'unknown@example.com', 'TK-ABCD-EFGH-JKLM', '127.0.0.1'))
      .rejects.toMatchObject({ key: 'errors.vote.invalidCredentials', statusCode: 401 });
  });

  it('returns waitMinutes after five wrong attempts', async () => {
    const station = {
      id: 'station-1',
      publicId: 'public-1',
      name: 'Election',
      mode: 'CLOSED_VOTE' as const,
      status: 'OPEN' as const,
      voteStartsAt: new Date(Date.now() - 1000),
      voteEndsAt: new Date(Date.now() + 60_000),
      resultsVisibility: 'CONCEALED' as const
    };
    let member = {
      id: 'member-1',
      pollingStationId: 'station-1',
      email: 'voter@example.com',
      votingTokenHash: '0'.repeat(64),
      failedLoginAttempts: 4,
      lockedUntil: null as Date | null,
      hasVoted: false,
      flagReason: null,
      votedAt: null,
      firstName: 'V',
      lastName: 'One',
      tokenDispatchedAt: null,
      dispatchStatus: 'SENT' as const,
      dispatchAttempts: 1,
      lastDispatchError: null
    };
    const repository = {
      findStation: async () => station,
      findVoterByEmail: async () => member,
      findVoter: async () => member,
      updateVoter: async (_id: string, values: Record<string, unknown>) => {
        member = { ...member, ...values } as typeof member;
        return member;
      },
      withTransaction: async <T>(operation: (repo: VotingRepositoryPort) => Promise<T>) =>
        operation(repository as unknown as VotingRepositoryPort)
    } as unknown as VotingRepositoryPort;
    const service = new VotingService(repository, {
      config: {
        tokenHmacSecret: 'voting-secret-at-least-32-characters',
        sessionSecret: 'session-secret-at-least-32-characters',
        publicPollBallotCeiling: 2500
      },
      ipRateLimiter: new InMemoryRateLimiter(100, 60_000),
      now: () => new Date()
    });

    await expect(service.enter('public-1', 'voter@example.com', 'TK-ABCD-EFGH-JKLM', '127.0.0.1'))
      .rejects.toMatchObject({
        key: 'errors.vote.tokenLocked',
        statusCode: 423,
        params: { waitMinutes: 15 }
      });
  });

  it('allows exactly one of 20 parallel restricted submissions', async () => {
    const station = {
      id: 'station-1',
      publicId: 'public-1',
      name: 'Election',
      mode: 'CLOSED_VOTE' as const,
      status: 'OPEN' as const,
      voteStartsAt: new Date(Date.now() - 1000),
      voteEndsAt: new Date(Date.now() + 60_000),
      resultsVisibility: 'CONCEALED' as const
    };
    const token = generateVoterToken();
    const normalizedResult = normalizeTokenInput(token);
    if (!normalizedResult.ok) throw new Error('test token invalid');
    const normalized = normalizedResult.normalized;
    const hash = await hashToken('voting-secret-at-least-32-characters', 'station-1', normalized);
    let member = {
      id: 'member-1',
      pollingStationId: 'station-1',
      email: 'voter@example.com',
      votingTokenHash: hash,
      failedLoginAttempts: 0,
      lockedUntil: null as Date | null,
      hasVoted: false,
      flagReason: null,
      votedAt: null,
      firstName: 'V',
      lastName: 'One',
      tokenDispatchedAt: null,
      dispatchStatus: 'SENT' as const,
      dispatchAttempts: 1,
      lastDispatchError: null
    };
    const category = { id: 'category-1', pollingStationId: 'station-1', title: 'Position', displayOrder: 0, createdAt: new Date() };
    const candidate = { id: 'candidate-1', categoryId: 'category-1', name: 'Candidate', cloudinaryPublicId: null, createdAt: new Date(), updatedAt: new Date() };
    const repository = {
      findStation: async () => station,
      findVoterByEmail: async () => member,
      findVoter: async () => member,
      findVoterByTokenHash: async () => member,
      updateVoter: async (_id: string, values: Record<string, unknown>) => {
        member = { ...member, ...values } as typeof member;
        return member;
      },
      listCategories: async () => [category],
      listCandidates: async () => [candidate],
      insertVotes: async () => undefined,
      withTransaction: async <T>(operation: (repo: VotingRepositoryPort) => Promise<T>) =>
        operation(repository as unknown as VotingRepositoryPort)
    } as unknown as VotingRepositoryPort;
    const service = new VotingService(repository, {
      config: {
        tokenHmacSecret: 'voting-secret-at-least-32-characters',
        sessionSecret: 'session-secret-at-least-32-characters',
        publicPollBallotCeiling: 2500
      },
      ipRateLimiter: new InMemoryRateLimiter(100, 60_000),
      now: () => new Date()
    });
    const entered = await service.enter('public-1', 'voter@example.com', token, '127.0.0.1');
    if (entered.alreadyVoted) throw new Error('new member unexpectedly already voted');
    const selections = [{ categoryId: 'category-1', candidateId: 'candidate-1' }];
    const outcomes = await Promise.all(
      Array.from({ length: 20 }, () =>
        service.submitClosed('public-1', entered.ballotSession, selections).catch((error) => error)
      )
    );
    const successes = outcomes.filter(
      (outcome) => !(outcome instanceof Error) && 'alreadyVoted' in outcome && outcome.alreadyVoted === false
    );
    expect(successes).toHaveLength(1);
  });
});
