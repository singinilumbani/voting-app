import type { stationModeEnum, stationStatusEnum } from '../db/schema/enums.js';

export type StationMode = (typeof stationModeEnum.enumValues)[number];
export type StationStatus = (typeof stationStatusEnum.enumValues)[number];

const transitions: Record<StationMode, Partial<Record<StationStatus, StationStatus[]>>> = {
  PUBLIC_POLL: {
    DRAFT: ['OPEN', 'CANCELLED'],
    OPEN: ['CLOSED', 'CANCELLED'],
    CLOSED: ['ARCHIVED']
  },
  CLOSED_VOTE: {
    DRAFT: ['OPEN', 'CANCELLED'],
    OPEN: ['CLOSED', 'CANCELLED'],
    CLOSED: ['ARCHIVED']
  }
};

export class StationLifecycle {
  transition(
    mode: StationMode,
    current: StationStatus,
    next: StationStatus,
    confirm?: string
  ):
    | { ok: true; status: StationStatus }
    | { ok: false; reason: 'invalid_transition' | 'confirmation_required' } {
    if (current === 'OPEN' && next === 'CANCELLED' && confirm !== 'CANCEL') {
      return { ok: false, reason: 'confirmation_required' };
    }
    if (!transitions[mode][current]?.includes(next)) {
      return { ok: false, reason: 'invalid_transition' };
    }
    return { ok: true, status: next };
  }

  isScheduled(
    station: {
      mode: StationMode;
      status: StationStatus;
      isLaunched: boolean;
      voteStartsAt: Date | null;
    },
    now: Date
  ): boolean {
    if (!station.voteStartsAt || station.voteStartsAt <= now) {
      return false;
    }
    return (
      station.status === 'DRAFT' && station.isLaunched
    );
  }
}
