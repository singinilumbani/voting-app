import { describe, expect, it } from 'vitest';
import { StationLifecycle } from './station-lifecycle.js';

const lifecycle = new StationLifecycle();

describe('StationLifecycle v4', () => {
  it.each([
    ['PUBLIC_POLL', 'DRAFT', 'OPEN'],
    ['PUBLIC_POLL', 'OPEN', 'CLOSED'],
    ['PUBLIC_POLL', 'CLOSED', 'ARCHIVED'],
    ['CLOSED_VOTE', 'DRAFT', 'OPEN'],
    ['CLOSED_VOTE', 'OPEN', 'CLOSED'],
    ['CLOSED_VOTE', 'CLOSED', 'ARCHIVED']
  ] as const)('allows %s transition %s to %s', (mode, current, next) => {
    expect(lifecycle.transition(mode, current, next)).toEqual({ ok: true, status: next });
  });

  it.each([
    ['CLOSED_VOTE', 'CLOSED', 'CANCELLED'],
    ['PUBLIC_POLL', 'ARCHIVED', 'CANCELLED']
  ] as const)('rejects removed or terminal transition %s %s to %s', (mode, current, next) => {
    expect(lifecycle.transition(mode, current, next).ok).toBe(false);
  });

  it('requires typed confirmation to cancel from OPEN', () => {
    expect(lifecycle.transition('CLOSED_VOTE', 'OPEN', 'CANCELLED')).toEqual({
      ok: false,
      reason: 'confirmation_required'
    });
    expect(lifecycle.transition('CLOSED_VOTE', 'OPEN', 'CANCELLED', 'CANCEL')).toEqual({
      ok: true,
      status: 'CANCELLED'
    });
  });

  it('allows cancellation from DRAFT and OPEN and forbids it after CLOSED', () => {
    expect(lifecycle.transition('PUBLIC_POLL', 'DRAFT', 'CANCELLED').ok).toBe(true);
    expect(lifecycle.transition('CLOSED_VOTE', 'OPEN', 'CANCELLED', 'CANCEL').ok).toBe(true);
    expect(lifecycle.transition('PUBLIC_POLL', 'CLOSED', 'CANCELLED', 'CANCEL').ok).toBe(false);
  });

  it('derives scheduled state for both modes', () => {
    const now = new Date('2026-01-01T00:00:00.000Z');
    const future = new Date('2026-01-02T00:00:00.000Z');
    expect(
      lifecycle.isScheduled(
        { mode: 'PUBLIC_POLL', status: 'DRAFT', isLaunched: true, voteStartsAt: future },
        now
      )
    ).toBe(true);
    expect(
      lifecycle.isScheduled(
        { mode: 'CLOSED_VOTE', status: 'DRAFT', isLaunched: true, voteStartsAt: future },
        now
      )
    ).toBe(true);
    expect(
      lifecycle.isScheduled(
        { mode: 'CLOSED_VOTE', status: 'DRAFT', isLaunched: false, voteStartsAt: future },
        now
      )
    ).toBe(false);
  });
});
