import { describe, expect, it } from 'vitest';
import { computePurgeAt } from './account-lifecycle.js';

describe('computePurgeAt', () => {
  const now = new Date('2026-01-10T00:00:00Z');
  const account = {
    accountType: 'TEMPORARY' as const,
    lastLoginAt: new Date('2026-01-09T00:00:00Z'),
    createdAt: new Date('2026-01-01T00:00:00Z')
  };

  it.each([3, 4, 5])('adds %i retention days after the latest conclusion', (days) => {
    const result = computePurgeAt(
      account,
      [
        {
          status: 'CLOSED',
          isLaunched: true,
          closedAt: new Date('2026-01-10T12:00:00Z'),
          createdAt: new Date('2026-01-01T00:00:00Z')
        },
        {
          status: 'ARCHIVED',
          isLaunched: true,
          closedAt: new Date('2026-01-11T12:00:00Z'),
          createdAt: new Date('2026-01-02T00:00:00Z')
        }
      ],
      { retentionDays: days, abandonedAccountDays: 30 },
      now
    );
    expect(result?.toISOString()).toBe(
      new Date(new Date('2026-01-11T12:00:00Z').getTime() + days * 24 * 60 * 60 * 1000).toISOString()
    );
  });

  it('uses null while a station is DRAFT or OPEN', () => {
    expect(computePurgeAt(
      account,
      [{
        status: 'OPEN',
        isLaunched: true,
        closedAt: null,
        createdAt: now
      }],
      { retentionDays: 4, abandonedAccountDays: 30 },
      now
    )).toBeNull();
  });

  it('uses 30 abandoned-account days for no launched station', () => {
    expect(computePurgeAt(
      account,
      [],
      { retentionDays: 4, abandonedAccountDays: 30 },
      now
    )?.toISOString()).toBe('2026-02-08T00:00:00.000Z');
  });

  it('returns null for LONG_TERM accounts', () => {
    expect(computePurgeAt(
      { ...account, accountType: 'LONG_TERM' },
      [],
      { retentionDays: 4, abandonedAccountDays: 30 },
      now
    )).toBeNull();
  });

  it('uses last_login for a station-less temporary account', () => {
    expect(computePurgeAt(
      account,
      [],
      { retentionDays: 4, abandonedAccountDays: 30 },
      now
    )?.toISOString()).toBe('2026-02-08T00:00:00.000Z');
  });
});
