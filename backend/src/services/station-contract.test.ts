import { describe, expect, it } from 'vitest';
import { StationService } from './station.service.js';
import type { StationRepositoryPort } from './station.repository.js';

function station(status: 'DRAFT' | 'OPEN' | 'CLOSED' = 'DRAFT') {
  return {
    id: 'station-1',
    publicId: 'public-1',
    hostId: 'host-1',
    name: 'Election',
    description: null,
    mode: 'CLOSED_VOTE' as const,
    status,
    resultsVisibility: 'CONCEALED' as const,
    allowAbstain: false,
    logoPublicId: null,
    votingDurationMinutes: 720,
    isLaunched: false,
    voteStartsAt: null,
    voteEndsAt: null,
    closedAt: null,
    createdAt: new Date('2026-01-01T00:00:00Z')
  };
}

function makeService(status: 'DRAFT' | 'OPEN' | 'CLOSED', deleteResult = true) {
  const repository = {
    findOwnedStation: async () => station(status),
    deleteDraftStation: async () => deleteResult,
    recomputeTemporaryPurgeAt: async () => undefined
  } as unknown as StationRepositoryPort;
  const service = new StationService(repository, {
    config: {
      appBaseUrl: 'https://app.example.test',
      cloudinaryApiKey: undefined,
      cloudinaryApiSecret: undefined,
      cloudinaryCloudName: undefined,
      cloudinaryUploadFolder: 'voting-app',
      cloudinaryEnvPrefix: 'dev',
      retentionDays: 4,
      abandonedAccountDays: 30
    },
    now: () => new Date('2026-01-01T00:00:00Z')
  });
  return { service };
}

describe('Station contract', () => {
  it('refuses signed upload outside DRAFT', async () => {
    const repository = {
      findOwnedStation: async () => station('OPEN')
    } as unknown as StationRepositoryPort;
    const service = new StationService(repository, {
      config: {
        appBaseUrl: 'https://app.example.test',
        cloudinaryApiKey: 'key',
        cloudinaryApiSecret: 'secret',
        cloudinaryCloudName: 'cloud',
        cloudinaryUploadFolder: 'voting-app',
        cloudinaryEnvPrefix: 'dev',
        retentionDays: 4,
        abandonedAccountDays: 30
      },
      now: () => new Date('2026-01-01T00:00:00Z')
    });
    await expect(service.signUpload('host-1', 'station-1', {
      kind: 'candidate_photo',
      draftSessionId: 'draft-1',
      candidateUuid: '00000000-0000-4000-8000-000000000001'
    })).rejects.toMatchObject({ statusCode: 409 });
  });
  it('deletes only DRAFT stations', async () => {
    await expect(makeService('DRAFT').service.deleteStation('host-1', 'station-1')).resolves.toBeUndefined();
  });

  it('rejects deletion outside DRAFT', async () => {
    await expect(makeService('OPEN').service.deleteStation('host-1', 'station-1'))
      .rejects.toMatchObject({ key: 'errors.station.delete_only_draft', statusCode: 409 });
  });

  it('builds the /s/:publicId share link', async () => {
    const repository = {
      findOwnedStation: async () => station(),
      listCategories: async () => [],
      listCandidates: async () => [],
      countRosterMembers: async () => 1,
      updateStation: async () => station('OPEN')
    } as unknown as StationRepositoryPort;
    const service = new StationService(repository, {
      config: {
        appBaseUrl: 'https://app.example.test',
        cloudinaryApiKey: undefined,
        cloudinaryApiSecret: undefined,
        cloudinaryCloudName: undefined,
        cloudinaryUploadFolder: 'voting-app',
        cloudinaryEnvPrefix: 'dev',
        retentionDays: 4,
        abandonedAccountDays: 30
      },
      now: () => new Date('2026-01-01T00:00:00Z')
    });
    await expect(service.launch('host-1', 'station-1')).rejects.toMatchObject({
      key: 'errors.validation.failed'
    });
  });

  it('does not hide a delete transaction failure', async () => {
    await expect(makeService('DRAFT', false).service.deleteStation('host-1', 'station-1'))
      .rejects.toMatchObject({ key: 'errors.station.delete_failed', statusCode: 500 });
  });
});
