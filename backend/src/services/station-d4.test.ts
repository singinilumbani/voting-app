import { describe, expect, it } from 'vitest';
import { StationService } from './station.service.js';
import type { StationRepositoryPort } from './station.repository.js';

describe('D4 start-voting warning', () => {
  it('returns unsent count before confirmation', async () => {
    const station = {
      id: 'station-1',
      publicId: 'public-1',
      hostId: 'host-1',
      name: 'Election',
      mode: 'CLOSED_VOTE' as const,
      status: 'DRAFT' as const,
      voteStartsAt: null,
      voteEndsAt: null,
      votingDurationMinutes: 720
    };
    const repository = {
      findOwnedStation: async () => station,
      countUnsents: async () => 7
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
    await expect(service.startVoting('host-1', 'station-1', false)).resolves.toMatchObject({
      requiresConfirmation: true,
      warningKey: 'warnings.station.pending_invitations',
      unsentCount: 7,
      pendingCount: 7
    });
  });
});
