import { describe, expect, it } from 'vitest';
import { retentionPurge } from './jobs.js';
import type { JobsRepositoryPort } from './jobs.types.js';

describe('D9 retention purge', () => {
  it.each([3, 4, 5])('purges raw data after %i days and keeps tallies', async (days) => {
    const now = new Date('2026-01-10T00:00:00Z');
    let emailJobsDeleted = 0;
    let rosterDeleted = 0;
    let devicesDeleted = 0;
    let archived = false;
    const repository = {
      findRetentionStations: async () => [{
        id: 'station-1',
        hostId: 'host-1',
        accountType: 'TEMPORARY',
        plan: 'FREE',
        closedAt: new Date(now.getTime() - days * 24 * 60 * 60 * 1000)
      }],
      deleteRawVoterBatch: async () => { rosterDeleted += 2; return 2; },
      deleteDeviceBatch: async () => { devicesDeleted += 1; return 1; },
      deleteEmailJobs: async () => { emailJobsDeleted += 3; return 3; },
      hasRawStationData: async () => false,
      archiveStation: async () => { archived = true; return true; },
      findTemporaryAccountsDue: async () => [],
      deleteTemporaryAccountBatch: async () => ({ deletedRows: 0, accountDeleted: false })
    } as unknown as JobsRepositoryPort;

    const cloudinary = {
      deleteElectionAssets: async () => true
    } as unknown as Parameters<typeof retentionPurge>[2];

    const result = await retentionPurge(repository, { now, retentionDays: days }, cloudinary);
    expect(result.voterRecordsDeleted).toBe(2);
    expect(result.deviceRecordsDeleted).toBe(1);
    expect(result.emailJobsDeleted).toBe(3);
    expect(rosterDeleted).toBe(2);
    expect(devicesDeleted).toBe(1);
    expect(emailJobsDeleted).toBe(3);
    expect(archived).toBe(true);
  });
});
