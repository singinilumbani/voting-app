import type { AppConfig } from '../config/env.js';
import { AppError, NotFoundError } from '../core/app-error.js';
import type { RosterRepository } from '../repositories/roster.repository.js';
import type { EmailDispatcherService } from './email.service.js';
import { generateVoterToken, hashToken, normalizeTokenInput } from '../shared/token/token.js';
import type { RateLimiter } from './rate-limiter.js';


export class InvitationService {
  constructor(
    private readonly repository: RosterRepository,
    private readonly dispatcher: EmailDispatcherService,
    private readonly config: Pick<
      AppConfig,
      | 'tokenHmacSecret'
      | 'appBaseUrl'
      | 'invitationDispatchPerStationPerHour'
      | 'invitationResendPerMemberPerHour'
    >,
    private readonly dispatchLimiter?: RateLimiter,
    private readonly resendLimiter?: RateLimiter
  ) {}

  async dispatch(hostId: string, stationId: string) {
    const station = await this.requireOwnedRestricted(hostId, stationId);
    this.requireDispatchAllowed(station.status);
    if (this.dispatchLimiter &&
        !(await this.dispatchLimiter.consume(`invitation-dispatch:station:${stationId}`))) {
      throw new AppError('errors.dispatch.rate_limited', 429);
    }
    const members = await this.repository.listDispatchable(station.id);
    let queued = 0;
    for (const member of members) {
      const updated = await this.queueMember(station, member);
      if (updated) queued += 1;
    }
    await this.dispatcher.processEmailQueue(20);
    const counts = await this.repository.dispatchCount(station.id);
    return { ...counts, queued };
  }

  async resend(hostId: string, stationId: string, memberId: string) {
    const station = await this.requireOwnedRestricted(hostId, stationId);
    this.requireDispatchAllowed(station.status);
    if (this.resendLimiter &&
        !(await this.resendLimiter.consume(`invitation-resend:member:${memberId}`))) {
      throw new AppError('errors.dispatch.rate_limited', 429);
    }
    const member = await this.repository.findById(station.id, memberId);
    if (!member) throw new NotFoundError('errors.roster.memberNotFound');
    if (!(await this.queueMember(station, member, true))) {
      throw new AppError('errors.dispatch.memberNotFound', 409);
    }
    await this.dispatcher.processEmailQueue(20);
    return { memberId, status: 'QUEUED' };
  }

  async status(hostId: string, stationId: string) {
    const station = await this.requireOwnedRestricted(hostId, stationId);
    const dispatchCounts = await this.repository.dispatchCount(station.id);
    const counts = {
      total:
        dispatchCounts.notSent +
        dispatchCounts.queued +
        dispatchCounts.sent +
        dispatchCounts.failed,
      ...dispatchCounts
    };
    return {
      counts,
      queuePending: counts.queued > 0,
      estimatedDailyCapacity: await this.dispatcher.estimatedDailyCapacity()
    };
  }

  private async queueMember(
    station: { id: string; publicId: string; name: string; voteStartsAt: Date | null; voteEndsAt: Date | null },
    member: { id: string; email: string; dispatchStatus: 'NOT_SENT' | 'QUEUED' | 'SENT' | 'FAILED'; dispatchAttempts: number },
    resend = false
  ): Promise<boolean> {
    if (!resend && (member.dispatchStatus === 'QUEUED' || member.dispatchStatus === 'SENT')) return false;
    const secret = this.config.tokenHmacSecret;
    if (!secret) throw new AppError('errors.dispatch.notConfigured', 503);
    const token = generateVoterToken();
    const normalized = normalizeTokenInput(token);
    if (!normalized.ok) throw new AppError('errors.dispatch.tokenGenerationFailed', 500);
    const hash = await hashToken(secret, station.id, normalized.normalized);
    const updated = await this.repository.updateDispatchIf(
      member.id,
      resend
        ? ['NOT_SENT', 'QUEUED', 'SENT', 'FAILED']
        : ['NOT_SENT', 'FAILED'],
      {
        votingTokenHash: hash,
        tokenDispatchedAt: new Date(),
        dispatchStatus: 'QUEUED',
        dispatchAttempts: member.dispatchAttempts + 1,
        lastDispatchError: null
      }
    );
    if (!updated) return false;

    const votingLink = new URL(`/s/${station.publicId}`, this.config.appBaseUrl).toString();
    const start = station.voteStartsAt?.toISOString() ?? 'Not scheduled';
    const end = station.voteEndsAt?.toISOString() ?? 'Not scheduled';
    await this.dispatcher.enqueueInvitation({
      stationId: station.id,
      recipientReference: member.id,
      recipient: member.email,
      groupName: station.name,
      votingLink,
      token,
      votingWindow: `${start} to ${end}`
    });
    return true;
  }

  private async requireOwnedRestricted(hostId: string, stationId: string) {
    const station = await this.repository.findOwnedStation(hostId, stationId);
    if (!station) throw new NotFoundError('errors.station.not_found');
    if (station.mode !== 'CLOSED_VOTE') throw new AppError('errors.roster.notRestricted', 409);
    return station;
  }

  private requireDispatchAllowed(status: string): void {
    if (status !== 'DRAFT' && status !== 'OPEN') {
      throw new AppError('errors.dispatch.closed', 403);
    }
  }
}
