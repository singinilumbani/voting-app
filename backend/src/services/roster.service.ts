import { AppError, NotFoundError, ValidationError } from '../core/app-error.js';
import type { AppConfig } from '../config/env.js';
import type { RateLimiter } from './rate-limiter.js';
import type { RosterRepository } from '../repositories/roster.repository.js';
import {
  dedupeRows,
  protectCsvCell,
  validateRosterRow,
  type RosterRowInput,
  type ValidatedRosterRow
} from '../shared/roster/index.js';

export type DispatchStatus = 'NOT_SENT' | 'QUEUED' | 'SENT' | 'FAILED';

export interface RosterServiceDependencies {
  config: Pick<AppConfig, 'rosterMaxMembers'>;
  importRateLimiter: RateLimiter;
  manualRateLimiter: RateLimiter;
}

export class RosterService {
  constructor(
    private readonly repository: RosterRepository,
    private readonly dependencies: RosterServiceDependencies
  ) {}

  async list(
    hostId: string,
    stationId: string,
    input: {
      search?: string;
      dispatchStatus?: DispatchStatus;
      hasVoted?: boolean;
      page: number;
      pageSize: number;
    }
  ) {
    await this.requireOwnedRestricted(hostId, stationId);
    const effectivePageSize = Math.min(200, Math.max(1, input.pageSize));
    const effectivePage = Math.max(1, input.page);
    const result = await this.repository.list(
      stationId,
      input.search ?? '',
      input.dispatchStatus,
      input.hasVoted,
      effectivePage,
      effectivePageSize
    );
    return {
      ...result,
      total: result.total,
      page: effectivePage,
      pageSize: effectivePageSize
    };
  }

  async import(hostId: string, stationId: string, rows: RosterRowInput[]) {
    if (rows.length > 500) throw new ValidationError({ reason: 'errors.roster.max_rows' });
    if (!(await this.dependencies.importRateLimiter.consume(`roster:import:${hostId}`))) {
      throw new AppError('errors.roster.rate_limited', 429);
    }
    const station = await this.requireOwnedRestricted(hostId, stationId);
    this.requireDraft(station.status);
    return this.repository.withTransaction(async () => {
      const currentCount = await this.repository.count(station.id);
      if (currentCount >= this.dependencies.config.rosterMaxMembers) {
        throw new AppError('errors.roster.limitReached', 409);
      }

      const deduped = dedupeRows(rows);
      const existingEmails = new Set(
        (
          await Promise.all(
            rows.map((row) =>
              typeof row.email === 'string'
                ? this.repository.findByEmail(
                    station.id,
                    row.email.trim().toLowerCase()
                  )
                : Promise.resolve(undefined)
            )
          )
        )
          .filter((member) => member !== undefined)
          .map((member) => member.email)
      );

      const valid: ValidatedRosterRow[] = [];
      const invalid: Array<{ index: number; errors: string[] }> = [];
      deduped.rows.forEach((result, index) => {
        if (!result.ok) {
          invalid.push({ index, errors: result.errors });
          return;
        }
        if (existingEmails.has(result.value!.email)) {
          invalid.push({ index, errors: ['DUPLICATE_EXISTING'] });
          return;
        }
        valid.push(result.value!);
      });

      if (currentCount + valid.length > this.dependencies.config.rosterMaxMembers) {
        throw new AppError('errors.roster.limitReached', 409);
      }

      const created = await this.repository.createMany(
        valid.map((row) => ({
          pollingStationId: station.id,
          firstName: row.firstName,
          lastName: row.lastName,
          email: row.email,
          dispatchStatus: 'NOT_SENT'
        }))
      );

      return { stored: created.length, invalid };
    });
  }

  async add(hostId: string, stationId: string, row: RosterRowInput) {
    if (!(await this.dependencies.manualRateLimiter.consume(`roster:manual:${hostId}`))) {
      throw new AppError('errors.roster.rate_limited', 429);
    }
    const station = await this.requireOwnedRestricted(hostId, stationId);
    this.requireDraft(station.status);
    return this.repository.withTransaction(async () => {
      const result = validateRosterRow(row);
      if (!result.ok) throw new ValidationError({ reason: 'errors.roster.validation' });
      if ((await this.repository.count(station.id)) >= this.dependencies.config.rosterMaxMembers) {
        throw new AppError('errors.roster.limitReached', 409);
      }
      const existing = await this.repository.findByEmail(station.id, result.value!.email);
      if (existing) throw new AppError('errors.roster.duplicateExisting', 409);
      const member = await this.repository.create({
        pollingStationId: station.id,
        firstName: result.value!.firstName,
        lastName: result.value!.lastName,
        email: result.value!.email,
        dispatchStatus: 'NOT_SENT'
      });
      if (!member) throw new AppError('errors.roster.createFailed', 500);
      return member;
    });
  }

  async update(hostId: string, stationId: string, memberId: string, row: RosterRowInput) {
    const station = await this.requireOwnedRestricted(hostId, stationId);
    this.requireDraft(station.status);
    return this.repository.withTransaction(async () => {
      const result = validateRosterRow(row);
      if (!result.ok) throw new ValidationError({ reason: 'errors.roster.validation' });
      const existing = await this.repository.findById(station.id, memberId);
      if (!existing) throw new NotFoundError('errors.roster.memberNotFound');
      const duplicate = await this.repository.findByEmail(station.id, result.value!.email);
      if (duplicate && duplicate.id !== memberId) {
        throw new AppError('errors.roster.duplicateExisting', 409);
      }
      const member = await this.repository.update(memberId, {
        firstName: result.value!.firstName,
        lastName: result.value!.lastName,
        email: result.value!.email
      });
      if (!member) throw new NotFoundError('errors.roster.memberNotFound');
      return member;
    });
  }

  async delete(hostId: string, stationId: string, memberId: string) {
    const station = await this.requireOwnedRestricted(hostId, stationId);
    this.requireDraft(station.status);
    return this.repository.withTransaction(async () => {
      const existing = await this.repository.findById(station.id, memberId);
      if (!existing) throw new NotFoundError('errors.roster.memberNotFound');
      await this.repository.delete(memberId);
    });
  }

  async exportCsv(hostId: string, stationId: string) {
    await this.requireOwnedRestricted(hostId, stationId);
    const members = await this.repository.listAllForCsv(stationId);
    const escape = (value: string) => {
      const safe = protectCsvCell(value);
      return `"${safe.replaceAll('"', '""')}"`;
    };
    const lines = [
      '"first_name","last_name","email","dispatch_status","has_voted"',
      ...members.map((member) =>
        [
          escape(member.firstName),
          escape(member.lastName),
          escape(member.email),
          escape(member.dispatchStatus),
          escape(member.hasVoted ? 'true' : 'false')
        ].join(',')
      )
    ];
    return lines.join('\r\n');
  }

  private async requireOwnedRestricted(hostId: string, stationId: string) {
    const station = await this.repository.findOwnedStation(hostId, stationId);
    if (!station) throw new NotFoundError('errors.station.not_found');
    if (station.mode !== 'CLOSED_VOTE') {
      throw new AppError('errors.roster.notRestricted', 409);
    }
    return station;
  }

  private requireDraft(status: string): void {
    if (status !== 'DRAFT') throw new AppError('errors.roster.locked', 403);
  }
}
