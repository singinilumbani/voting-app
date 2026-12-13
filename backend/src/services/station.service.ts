import type { AppConfig } from '../config/env.js';
import { AppError, NotFoundError, ValidationError } from '../core/app-error.js';
import { VOTING_WINDOW } from '../shared/constants.js';
import { StationLifecycle, type StationMode, type StationStatus } from './station-lifecycle.js';
import type { StationRepositoryPort, StationRecord } from './station.repository.js';
import { CloudinaryError, CloudinaryService } from './cloudinary.service.js';


export interface StationServiceDependencies {
  config: Pick<
    AppConfig,
    | 'appBaseUrl'
    | 'cloudinaryApiKey'
    | 'cloudinaryApiSecret'
    | 'cloudinaryCloudName'
    | 'cloudinaryUploadFolder'
    | 'cloudinaryEnvPrefix'
    | 'retentionDays'
    | 'abandonedAccountDays'
  >;
  now?: () => Date;
  randomBytes?: (size: number) => Uint8Array;
  cloudinary?: CloudinaryService;
}

export class StationService {
  private readonly lifecycle = new StationLifecycle();
  private readonly now: () => Date;
  private readonly randomBytes: (size: number) => Uint8Array;

  constructor(
    private readonly repository: StationRepositoryPort,
    private readonly dependencies: StationServiceDependencies
  ) {
    this.now = dependencies.now ?? (() => new Date());
    this.randomBytes =
      dependencies.randomBytes ?? ((size) => crypto.getRandomValues(new Uint8Array(size)));
  }

  async createStation(
    hostId: string,
    input: {
      name: string;
      description?: string | null;
      mode: StationMode;
      resultsVisibility?: 'IMMEDIATE' | 'CONCEALED';
      allowAbstain: boolean;
    }
  ) {
    const publicId = Array.from(this.randomBytes(16), (byte) =>
      byte.toString(16).padStart(2, '0')
    ).join('');
    const station = await this.repository.createStation({
      publicId,
      hostId,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      mode: input.mode,
      resultsVisibility: input.resultsVisibility ?? 'CONCEALED',
      allowAbstain: input.allowAbstain
    });
    if (!station) {
      throw new AppError('errors.station.create_failed', 500);
    }
    return station;
  }

  async updateStation(
    hostId: string,
    stationId: string,
    input: {
      name?: string;
      description?: string | null;
      resultsVisibility?: 'IMMEDIATE' | 'CONCEALED';
      allowAbstain?: boolean;
    }
  ) {
    const station = await this.requireOwned(hostId, stationId);
    this.requireStatus(station, ['DRAFT']);
    const updated = await this.repository.updateStation(hostId, stationId, {
      ...(input.name === undefined ? {} : { name: input.name.trim() }),
      ...(input.description === undefined
        ? {}
        : { description: input.description?.trim() || null }),
      ...(input.resultsVisibility === undefined
        ? {}
        : { resultsVisibility: input.resultsVisibility }),
      ...(input.allowAbstain === undefined ? {} : { allowAbstain: input.allowAbstain })
    });
    if (!updated) {
      throw new NotFoundError('errors.station.not_found');
    }
    return updated;
  }

  async createCategory(hostId: string, stationId: string, title: string) {
    const station = await this.requireOwned(hostId, stationId);
    this.requireStatus(station, ['DRAFT']);
    const existing = await this.repository.listCategories(stationId);
    const category = await this.repository.createCategory({
      pollingStationId: stationId,
      title: title.trim(),
      displayOrder: existing.length
    });
    if (!category) {
      throw new AppError('errors.station.category_create_failed', 500);
    }
    return category;
  }

  async renameCategory(hostId: string, stationId: string, categoryId: string, title: string) {
    await this.requireDraftCategory(hostId, stationId, categoryId);
    const category = await this.repository.updateCategory(categoryId, { title: title.trim() });
    if (!category) {
      throw new NotFoundError('errors.station.category_not_found');
    }
    return category;
  }

  async reorderCategories(hostId: string, stationId: string, categoryIds: string[]) {
    await this.requireDraft(hostId, stationId);
    const categories = await this.repository.listCategories(stationId);
    if (
      categories.length !== categoryIds.length ||
      new Set(categoryIds).size !== categoryIds.length ||
      categories.some((category) => !categoryIds.includes(category.id))
    ) {
      throw new ValidationError({ reason: 'errors.station.category_order_invalid' });
    }
    return this.repository.withTransaction(async (repository) => {
      for (const [displayOrder, categoryId] of categoryIds.entries()) {
        await repository.updateCategory(categoryId, { displayOrder });
      }
      return repository.listCategories(stationId);
    });
  }

  async deleteCategory(hostId: string, stationId: string, categoryId: string) {
    await this.requireDraftCategory(hostId, stationId, categoryId);
    await this.repository.deleteCategory(categoryId);
  }

  async createCandidate(
    hostId: string,
    stationId: string,
    categoryId: string,
    input: { name: string; stagingPublicId?: string }
  ) {
    const station = await this.requireOwned(hostId, stationId);
    this.requireStatus(station, ['DRAFT']);
    const category = await this.repository.findOwnedCategory(hostId, stationId, categoryId);
    if (!category) {
      throw new NotFoundError('errors.station.category_not_found');
    }
    let cloudinaryPublicId: string | null = null;
    let candidateUuid = crypto.randomUUID();
    if (input.stagingPublicId) {
      if (!this.dependencies.cloudinary ||
          !this.dependencies.cloudinary.assertOwnsHostStagingPublicId(hostId, input.stagingPublicId)) {
        throw new AppError('errors.cloudinary.staging_prefix_invalid', 403);
      }
      const stagingLeaf = input.stagingPublicId.split('/').at(-1);
      if (!stagingLeaf ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(stagingLeaf)) {
        throw new AppError('errors.cloudinary.staging_prefix_invalid', 403);
      }
      candidateUuid = stagingLeaf as typeof candidateUuid;
      const target = `${this.dependencies.config.cloudinaryEnvPrefix}/elections/${hostId}/${stationId}/candidates/${candidateUuid}`;
      try {
        cloudinaryPublicId = await this.dependencies.cloudinary.rename(input.stagingPublicId, target);
      } catch (error) {
        if (error instanceof CloudinaryError) throw new AppError(error.messageKey, 502);
        throw new AppError('errors.cloudinary.rename_failed', 502);
      }
    }
    return this.repository.withTransaction(async (repository) => {
      const candidate = await repository.createCandidate({
        id: candidateUuid,
        categoryId,
        name: input.name.trim(),
        cloudinaryPublicId
      });
      if (!candidate) {
        throw new AppError('errors.station.candidate_create_failed', 500);
      }
      await repository.addActivity({
        pollingStationId: stationId,
        actorUserId: hostId,
        eventType: 'CANDIDATE_ADDED'
      });
      return candidate;
    });
  }

  async editCandidate(
    hostId: string,
    stationId: string,
    candidateId: string,
    input: { name?: string; stagingPublicId?: string }
  ) {
    const station = await this.requireOwned(hostId, stationId);
    this.requireStatus(station, ['DRAFT']);
    const existing = await this.repository.findOwnedCandidate(hostId, stationId, candidateId);
    if (!existing) {
      throw new NotFoundError('errors.station.candidate_not_found');
    }
    let cloudinaryPublicId: string | undefined;
    if (input.stagingPublicId) {
      if (!this.dependencies.cloudinary ||
          !this.dependencies.cloudinary.assertOwnsHostStagingPublicId(hostId, input.stagingPublicId)) {
        throw new AppError('errors.cloudinary.staging_prefix_invalid', 403);
      }
      const target = `${this.dependencies.config.cloudinaryEnvPrefix}/elections/${hostId}/${stationId}/candidates/${candidateId}`;
      try {
        cloudinaryPublicId = await this.dependencies.cloudinary.rename(input.stagingPublicId, target);
      } catch (error) {
        if (error instanceof CloudinaryError) throw new AppError(error.messageKey, 502);
        throw new AppError('errors.cloudinary.rename_failed', 502);
      }
    }
    return this.repository.withTransaction(async (repository) => {
      const candidate = await repository.updateCandidate(candidateId, {
        ...(input.name === undefined ? {} : { name: input.name.trim() }),
        ...(cloudinaryPublicId === undefined ? {} : { cloudinaryPublicId }),
        updatedAt: this.now()
      });
      if (!candidate) {
        throw new NotFoundError('errors.station.candidate_not_found');
      }
      await repository.addActivity({
        pollingStationId: stationId,
        actorUserId: hostId,
        eventType: 'CANDIDATE_EDITED'
      });
      return candidate;
    });
  }

  async deleteCandidate(hostId: string, stationId: string, candidateId: string) {
    const station = await this.requireOwned(hostId, stationId);
    this.requireStatus(station, ['DRAFT']);
    const existing = await this.repository.findOwnedCandidate(hostId, stationId, candidateId);
    if (!existing) {
      throw new NotFoundError('errors.station.candidate_not_found');
    }
    await this.repository.deleteCandidate(candidateId);
  }

  async signUpload(
    hostId: string,
    stationId: string,
    input: {
      kind: 'candidate_photo' | 'host_branding';
      candidateUuid?: string;
      draftSessionId: string;
    }
  ) {
    const station = await this.requireOwned(hostId, stationId);
    this.requireStatus(station, ['DRAFT']);
    if (!this.dependencies.cloudinary) {
      throw new AppError('errors.cloudinary.not_configured', 503);
    }
    try {
      return await this.dependencies.cloudinary.signUpload({
        kind: input.kind,
        hostId,
        stationId,
        draftSessionId: input.draftSessionId,
        candidateUuid: input.candidateUuid
      });
    } catch (error) {
      if (error instanceof CloudinaryError) {
        throw new AppError(error.messageKey, error.messageKey === 'errors.cloudinary.not_configured' ? 503 : 400);
      }
      throw new AppError('errors.cloudinary.signing_failed', 500);
    }
  }

  async updateLogo(hostId: string, stationId: string, stagingPublicId: string) {
    const station = await this.requireOwned(hostId, stationId);
    this.requireStatus(station, ['DRAFT']);
    if (!this.dependencies.cloudinary ||
        !this.dependencies.cloudinary.assertOwnsHostStagingPublicId(hostId, stagingPublicId)) {
      throw new AppError('errors.cloudinary.staging_prefix_invalid', 403);
    }
    const target = `${this.dependencies.config.cloudinaryEnvPrefix}/elections/${hostId}/${stationId}/branding/logo`;
    let logoPublicId: string;
    try {
      logoPublicId = await this.dependencies.cloudinary.rename(stagingPublicId, target);
    } catch (error) {
      if (error instanceof CloudinaryError) throw new AppError(error.messageKey, 502);
      throw new AppError('errors.cloudinary.rename_failed', 502);
    }
    const updated = await this.repository.updateStation(hostId, stationId, { logoPublicId });
    if (!updated) throw new NotFoundError('errors.station.not_found');
    return updated;
  }

  async setVotingConfig(
    hostId: string,
    stationId: string,
    input: { startMode: 'NOW' | 'SCHEDULED'; startsAt?: Date; durationMinutes: number }
  ) {
    const station = await this.requireOwned(hostId, stationId);
    this.requireStatus(station, ['DRAFT']);
    if (
      !Number.isInteger(input.durationMinutes) ||
      input.durationMinutes < VOTING_WINDOW.minimumMilliseconds / 60_000 ||
      input.durationMinutes > VOTING_WINDOW.maximumMilliseconds / 60_000
    ) {
      throw new ValidationError({ reason: 'errors.station.voting_duration_invalid' });
    }
    const now = this.now();
    let voteStartsAt: Date | null = null;
    if (input.startMode === 'SCHEDULED') {
      if (!input.startsAt || input.startsAt <= now) {
        throw new ValidationError({ reason: 'errors.station.scheduled_start_invalid' });
      }
      const latestStart =
        now.getTime() + VOTING_WINDOW.startWithinMilliseconds;
      const earliestStart = now.getTime();
      if (input.startsAt.getTime() < earliestStart || input.startsAt.getTime() > latestStart) {
        throw new ValidationError({ reason: 'errors.station.scheduled_start_invalid' });
      }
      voteStartsAt = input.startsAt;
    }
    const updated = await this.repository.updateStation(hostId, stationId, {
      voteStartsAt,
      voteEndsAt: voteStartsAt
        ? new Date(voteStartsAt.getTime() + input.durationMinutes * 60_000)
        : null,
      votingDurationMinutes: input.durationMinutes
    });
    if (!updated) {
      throw new NotFoundError('errors.station.not_found');
    }
    return updated;
  }

  async launch(hostId: string, stationId: string) {
    const station = await this.requireOwned(hostId, stationId);
    this.requireStatus(station, ['DRAFT']);
    const categories = await this.repository.listCategories(stationId);
    const candidates = await this.repository.listCandidates(stationId);
    const ballotComplete =
      categories.length > 0 &&
      categories.every(
        (category) =>
          candidates.filter((candidate) => candidate.categoryId === category.id).length >= 2
      );
    if (!station.name.trim() || !ballotComplete) {
      throw new ValidationError({ reason: 'errors.station.ballot_incomplete' });
    }
    if (
      station.mode === 'CLOSED_VOTE' &&
      (await this.repository.countRosterMembers(stationId)) < 1
    ) {
      throw new ValidationError({ reason: 'errors.station.roster_required' });
    }
    const now = this.now();
    const voteStartsAt = station.voteStartsAt;
    const scheduled = Boolean(voteStartsAt && voteStartsAt > now);
    if (
      scheduled &&
      voteStartsAt!.getTime() - now.getTime() > VOTING_WINDOW.startWithinMilliseconds
    ) {
      throw new ValidationError({ reason: 'errors.station.scheduled_start_invalid' });
    }
    const end = voteStartsAt
      ? station.voteEndsAt
      : new Date(now.getTime() + station.votingDurationMinutes * 60_000);
    const updated = await this.repository.updateStation(hostId, stationId, {
      isLaunched: true,
      status: scheduled ? 'DRAFT' : 'OPEN',
      voteStartsAt: voteStartsAt ?? now,
      voteEndsAt: end
    });
    if (!updated) {
      throw new NotFoundError('errors.station.not_found');
    }
    await this.repository.recomputeTemporaryPurgeAt(hostId, this.now(), {
      retentionDays: this.dependencies.config.retentionDays,
      abandonedAccountDays: this.dependencies.config.abandonedAccountDays
    });
    return this.launchResult(updated);
  }

  async startVoting(hostId: string, stationId: string, confirm: boolean) {
    const station = await this.requireOwned(hostId, stationId);
    this.requireStatus(station, ['DRAFT']);
    const unsentCount =
      station.mode === 'CLOSED_VOTE'
        ? await this.repository.countUnsents(stationId)
        : 0;
    if (!confirm) {
      return {
        requiresConfirmation: true,
        warningKey: station.mode === 'CLOSED_VOTE'
          ? 'warnings.station.pending_invitations'
          : 'warnings.station.start_voting',
        pendingCount: unsentCount,
        unsentCount
      };
    }
    await this.validateLaunchRequirements(station);
    const now = this.now();
    const voteStartsAt = station.voteStartsAt ?? now;
    const voteEndsAt =
      station.voteEndsAt ??
      new Date(voteStartsAt.getTime() + station.votingDurationMinutes * 60_000);
    const nextStatus: StationStatus = voteStartsAt > now ? 'DRAFT' : 'OPEN';
    const transition = this.lifecycle.transition(station.mode, station.status, nextStatus);
    if (!transition.ok) {
      throw new AppError('errors.station.invalid_transition', 409);
    }
    const updated = await this.repository.updateStation(hostId, stationId, {
      status: nextStatus,
      voteStartsAt,
      voteEndsAt
    });
    if (!updated) {
      throw new NotFoundError('errors.station.not_found');
    }
    await this.repository.recomputeTemporaryPurgeAt(hostId, now, {
      retentionDays: this.dependencies.config.retentionDays,
      abandonedAccountDays: this.dependencies.config.abandonedAccountDays
    });
    return { requiresConfirmation: false, station: updated };
  }

  async cancel(hostId: string, stationId: string, confirm?: string) {
    const station = await this.requireOwned(hostId, stationId);
    const transition = this.lifecycle.transition(
      station.mode,
      station.status,
      'CANCELLED',
      confirm
    );
    if (!transition.ok) {
      throw new AppError(
        transition.reason === 'confirmation_required'
          ? 'errors.station.cancel_confirmation_required'
          : 'errors.station.invalid_transition',
        409
      );
    }
    if (station.status === 'DRAFT' && this.dependencies.cloudinary) {
      await this.dependencies.cloudinary.deleteElectionAssets(hostId, stationId);
    }
    const updated = await this.repository.updateStation(hostId, stationId, {
      status: 'CANCELLED',
      closedAt: this.now()
    });
    if (!updated) {
      throw new NotFoundError('errors.station.not_found');
    }
    await this.repository.recomputeTemporaryPurgeAt(hostId, this.now(), {
      retentionDays: this.dependencies.config.retentionDays,
      abandonedAccountDays: this.dependencies.config.abandonedAccountDays
    });
    return updated;
  }

  async deleteStation(hostId: string, stationId: string): Promise<void> {
    const station = await this.requireOwned(hostId, stationId);
    if (station.status !== 'DRAFT') {
      throw new AppError('errors.station.delete_only_draft', 409);
    }
    if (this.dependencies.cloudinary) {
      try {
        await this.dependencies.cloudinary.deleteElectionAssets(hostId, stationId);
      } catch {
        // Cloudinary purge failures must not block station deletion.
      }
    }
    const deleted = await this.repository.deleteDraftStation(hostId, stationId);
    if (!deleted) {
      throw new AppError('errors.station.delete_failed', 500);
    }
  }

  async list(hostId: string, filter: 'All' | 'Active' | 'Scheduled' | 'Past', search = '') {
    const now = this.now();
    const term = search.trim().toLocaleLowerCase();
    return (await this.repository.listOwnedStations(hostId))
      .filter((station) => !term || station.name.toLocaleLowerCase().includes(term))
      .filter((station) => {
        const scheduled = this.lifecycle.isScheduled(station, now);
        if (filter === 'Scheduled') return scheduled;
        if (filter === 'Active') return ['OPEN'].includes(station.status);
        if (filter === 'Past')
          return ['CLOSED', 'ARCHIVED', 'CANCELLED'].includes(station.status);
        return true;
      })
      .map((station) => ({ ...station, scheduled: this.lifecycle.isScheduled(station, now) }));
  }

  async detail(hostId: string, stationId: string) {
    const station = await this.requireOwned(hostId, stationId);
    const categories = await this.repository.listCategories(stationId);
    const candidates = await this.repository.listCandidates(stationId);
    return {
      ...station,
      scheduled: this.lifecycle.isScheduled(station, this.now()),
      categories: categories.map((category) => ({
        ...category,
        candidates: candidates.filter((candidate) => candidate.categoryId === category.id)
      }))
    };
  }

  async activity(hostId: string, stationId: string) {
    await this.requireOwned(hostId, stationId);
    return this.repository.listActivity(hostId, stationId);
  }

  async publicStation(publicId: string) {
    const station = await this.repository.findPublicStation(publicId);
    if (!station) {
      throw new NotFoundError('errors.station.not_found');
    }
    const categories = await this.repository.listCategories(station.id);
    const candidates = await this.repository.listCandidates(station.id);
    const now = this.now();
    const ballotVisible =
      station.status === 'OPEN' &&
      (!station.voteStartsAt || station.voteStartsAt <= now) &&
      (!station.voteEndsAt || station.voteEndsAt > now);
    return {
      publicId: station.publicId,
      name: station.name,
      mode: station.mode,
      status: station.status,
      voteStartsAt: station.voteStartsAt,
      voteEndsAt: station.voteEndsAt,
      allowAbstain: station.allowAbstain,
      resultsVisibility: station.resultsVisibility,
      ...(ballotVisible
        ? {
            categories: categories.map((category) => ({
              id: category.id,
              title: category.title,
              displayOrder: category.displayOrder,
              candidates: candidates
                .filter((candidate) => candidate.categoryId === category.id)
                .map(({ id, name, cloudinaryPublicId }) => ({
                  id,
                  name,
                  cloudinaryPublicId
                }))
            }))
          }
        : {})
    };
  }

  private async requireOwned(hostId: string, stationId: string): Promise<StationRecord> {
    const station = await this.repository.findOwnedStation(hostId, stationId);
    if (!station) {
      throw new NotFoundError('errors.station.not_found');
    }
    return station;
  }

  private async requireDraft(hostId: string, stationId: string): Promise<StationRecord> {
    const station = await this.requireOwned(hostId, stationId);
    this.requireStatus(station, ['DRAFT']);
    return station;
  }

  private async requireDraftCategory(hostId: string, stationId: string, categoryId: string) {
    await this.requireDraft(hostId, stationId);
    const category = await this.repository.findOwnedCategory(hostId, stationId, categoryId);
    if (!category) {
      throw new NotFoundError('errors.station.category_not_found');
    }
    return category;
  }

  private requireStatus(station: StationRecord, allowed: StationStatus[]) {
    if (!allowed.includes(station.status)) {
      throw new AppError('errors.station.locked', 409);
    }
  }

  private async validateLaunchRequirements(station: StationRecord): Promise<void> {
    const categories = await this.repository.listCategories(station.id);
    const candidates = await this.repository.listCandidates(station.id);
    const ballotComplete =
      Boolean(station.name.trim()) &&
      categories.length > 0 &&
      categories.every(
        (category) =>
          candidates.filter((candidate) => candidate.categoryId === category.id).length >= 2
      );
    if (!ballotComplete) {
      throw new ValidationError({ reason: 'errors.station.ballot_incomplete' });
    }
    if (
      station.mode === 'CLOSED_VOTE' &&
      (await this.repository.countRosterMembers(station.id)) < 1
    ) {
      throw new ValidationError({ reason: 'errors.station.roster_required' });
    }
  }

  private launchResult(station: StationRecord) {
    const url = new URL(
      `/s/${station.publicId}`,
      this.dependencies.config.appBaseUrl
    ).toString();
    return {
      station,
      publicId: station.publicId,
      shareLink: url
    };
  }
}
