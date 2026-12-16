import { describe, expect, it } from 'vitest';
import { InvitationService } from './invitation.service.js';
import type { RosterRepository } from '../repositories/roster.repository.js';
import type { EmailDispatcherService } from './email.service.js';

function makeContext(
  dispatchCounts = { notSent: 0, queued: 1, sent: 0, failed: 0 },
  dailyCapacity = 300
) {
  const members = [
    {
      id: 'member-1',
      pollingStationId: 'station-1',
      email: 'voter@example.com',
      firstName: 'Voter',
      lastName: 'One',
      dispatchStatus: 'NOT_SENT' as const,
      dispatchAttempts: 0,
      votingTokenHash: null,
      tokenDispatchedAt: null,
      lastDispatchError: null,
      failedLoginAttempts: 0,
      lockedUntil: null,
      hasVoted: false,
      votedAt: null,
      flagReason: null
    }
  ];
  const repository = {
    findOwnedStation: async () => ({
      id: 'station-1',
      publicId: 'public-1',
      name: 'Election',
      mode: 'CLOSED_VOTE',
      status: 'DRAFT',
      voteStartsAt: new Date('2026-01-01T10:00:00Z'),
      voteEndsAt: new Date('2026-01-01T12:00:00Z')
    }),
    listDispatchable: async () => members,
    findById: async (_stationId: string, memberId: string) =>
      members.find((member) => member.id === memberId),
    updateDispatchIf: async (_memberId: string, _statuses: string[], values: Record<string, unknown>) => {
      const member = members[0]!;
      Object.assign(member, values);
      return member;
    },
    dispatchCount: async () => dispatchCounts,
    withTransaction: async () => undefined
  } as unknown as RosterRepository;
  const enqueued: Array<{ token: string }> = [];
  const dispatcher = {
    enqueueInvitation: async (input: { token: string }) => {
      enqueued.push({ token: input.token });
    },
    processEmailQueue: async () => ({ sent: 1, failed: 0, retried: 0 }),
    estimatedDailyCapacity: async () => dailyCapacity
  } as unknown as EmailDispatcherService;
  return { repository, dispatcher, enqueued, members };
}

describe('InvitationService', () => {
  it('generates and rotates tokens on dispatch and resend', async () => {
    const context = makeContext();
    const service = new InvitationService(context.repository, context.dispatcher, {
      tokenHmacSecret: 'voting-secret-at-least-32-characters',
      appBaseUrl: 'https://app.example.test',
      invitationDispatchPerStationPerHour: 6,
      invitationResendPerMemberPerHour: 10
    });
    await service.dispatch('host-1', 'station-1');
    expect(context.enqueued).toHaveLength(1);
    expect(context.enqueued[0]?.token).toMatch(/^TK-[0-9ABCDEFGHJKMNPQRSTVWXYZ]{4}-[0-9ABCDEFGHJKMNPQRSTVWXYZ]{4}-[0-9ABCDEFGHJKMNPQRSTVWXYZ]{4}$/u);
    expect(context.members[0]?.votingTokenHash).toMatch(/^[0-9a-f]{64}$/u);
    const oldHash = context.members[0]?.votingTokenHash;
    await service.resend('host-1', 'station-1', 'member-1');
    expect(context.enqueued).toHaveLength(2);
    expect(context.members[0]?.votingTokenHash).not.toBe(oldHash);
  });

  it.each([
    {
      dispatchCounts: { notSent: 2, queued: 3, sent: 4, failed: 1 },
      expectedTotal: 10,
      queuePending: true
    },
    {
      dispatchCounts: { notSent: 2, queued: 0, sent: 4, failed: 1 },
      expectedTotal: 7,
      queuePending: false
    }
  ])('returns typed status counts and capacity for queued count $dispatchCounts.queued', async ({
    dispatchCounts,
    expectedTotal,
    queuePending
  }) => {
    const context = makeContext(dispatchCounts, 300);
    const service = new InvitationService(context.repository, context.dispatcher, {
      tokenHmacSecret: 'voting-secret-at-least-32-characters',
      appBaseUrl: 'https://app.example.test',
      invitationDispatchPerStationPerHour: 6,
      invitationResendPerMemberPerHour: 10
    });
    const result = await service.status('host-1', 'station-1');

    expect(result).toEqual({
      counts: {
        total: expectedTotal,
        ...dispatchCounts
      },
      queuePending,
      estimatedDailyCapacity: 300
    });
    expect(typeof result.queuePending).toBe('boolean');
    for (const value of Object.values(result.counts)) {
      expect(typeof value).toBe('number');
    }
  });

  it('does not dispatch after CLOSED', async () => {
    const context = makeContext();
    (context.repository.findOwnedStation as unknown) = async () => ({
      id: 'station-1',
      publicId: 'public-1',
      name: 'Election',
      mode: 'CLOSED_VOTE',
      status: 'CLOSED',
      voteStartsAt: null,
      voteEndsAt: null
    });
    const service = new InvitationService(context.repository, context.dispatcher, {
      tokenHmacSecret: 'voting-secret-at-least-32-characters',
      appBaseUrl: 'https://app.example.test',
      invitationDispatchPerStationPerHour: 6,
      invitationResendPerMemberPerHour: 10
    });
    await expect(service.dispatch('host-1', 'station-1')).rejects.toMatchObject({
      key: 'errors.dispatch.closed',
      statusCode: 403
    });
  });
});
