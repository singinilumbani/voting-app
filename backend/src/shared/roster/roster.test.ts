import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import {
  dedupeRows,
  isValidEmail,
  normalizeEmail,
  protectCsvCell,
  sanitizeName,
  validateRosterRow
} from './roster.js';

describe('roster shared module', () => {
  it('reads and validates the exported test vectors', async () => {
    const path = new URL('../../../docs/test-vectors/roster-validation.json', import.meta.url);
    const vectors = JSON.parse(await readFile(path, 'utf8')) as {
      valid: Array<{ row: unknown; normalized: unknown }>;
      invalid: Array<{ row: unknown; errors: string[] }>;
    };
    for (const vector of vectors.valid) {
      expect(validateRosterRow(vector.row as never).value).toEqual(vector.normalized);
    }
    for (const vector of vectors.invalid) {
      expect(validateRosterRow(vector.row as never).errors).toEqual(vector.errors);
    }
  });

  it('normalizes email and rejects practical invalid syntax', () => {
    expect(normalizeEmail('  Voter@Example.COM ')).toBe('voter@example.com');
    expect(isValidEmail('voter@example.com')).toBe(true);
    expect(isValidEmail('voter@localhost')).toBe(false);
    expect(isValidEmail('bad..dots@example.com')).toBe(false);
  });

  it('sanitizes names and spreadsheet formula injection', () => {
    expect(sanitizeName('  Mary   Jane  ')).toBe('Mary Jane');
    expect(sanitizeName("=cmd|' /C calc'!A0")).toBe("cmd|' /C calc'!A0");
    expect(sanitizeName('+SUM(1,1)')).toBe('SUM(1,1)');
    expect(sanitizeName('++=cmd')).toBe("cmd");
    expect(sanitizeName('@evil')).toBe('evil');
    expect(sanitizeName('-1+2')).toBe('1+2');
    expect(sanitizeName('\t=1+1')).toBe('1+1');
    expect(sanitizeName(' \r\n + ==evil')).toBe('evil');
    expect(sanitizeName('===')).toBe('');
  });

  it('deduplicates case-insensitive whitespace-normalized emails', () => {
    const result = dedupeRows([
      { firstName: 'A', lastName: 'A', email: ' voter@example.com ' },
      { firstName: 'B', lastName: 'B', email: 'VOTER@EXAMPLE.COM' }
    ]);
    expect(result.rows[1]?.errors).toEqual(['DUPLICATE_IN_BATCH']);
  });

  it('protects CSV formula cells', () => {
    expect(protectCsvCell('=cmd')).toBe('cmd');
    expect(protectCsvCell('+SUM(1,1)')).toBe('SUM(1,1)');
    expect(protectCsvCell('++=cmd')).toBe('cmd');
    expect(protectCsvCell('@evil')).toBe('evil');
    expect(protectCsvCell('-1+2')).toBe('1+2');
    expect(protectCsvCell('\t=1+1')).toBe('1+1');
    expect(protectCsvCell('===')).toBe('');
  });
});
