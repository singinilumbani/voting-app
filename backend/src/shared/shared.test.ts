import { describe, expect, it } from 'vitest';
import {
  stationStatusSchema,
  pollingStationDtoSchema,
  normalizeTokenInput
} from './index.js';

describe('v4 shared schemas', () => {
  it('accepts only v4 station statuses', () => {
    expect(stationStatusSchema.parse('OPEN')).toBe('OPEN');
    expect(stationStatusSchema.parse('CLOSED')).toBe('CLOSED');
    expect(() => stationStatusSchema.parse('REG_OPEN')).toThrow();
    expect(() => stationStatusSchema.parse('VOTE_OPEN')).toThrow();
  });

  it('removes mobile and voter-cap DTO fields', () => {
    const station = pollingStationDtoSchema.parse({
      id: '00000000-0000-4000-8000-000000000001',
      publicId: 'share-id',
      name: 'Election',
      mode: 'CLOSED_VOTE',
      status: 'DRAFT',
      resultsVisibility: 'CONCEALED',
      allowAbstain: true
    });
    expect(station.mode).toBe('CLOSED_VOTE');
  });

  it('keeps token utilities', () => {
    expect(normalizeTokenInput('TK-1234-5678-9ABC').ok).toBe(true);
  });
});
