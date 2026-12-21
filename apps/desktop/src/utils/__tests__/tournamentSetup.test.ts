import { describe, expect, it } from 'vitest';
import type { LocalModel } from '@/types/localModel.types';
import {
  describeTournamentError,
  parseWholeNumber,
  uploadEligibility,
  validateAbsenceTimeout,
  validateGamesPerPairing,
  validateModelCount,
} from '@/utils/tournamentSetup';

const model = (irJson: string, registeredRemotely: boolean): LocalModel => ({
  id: 'h', name: 'M', hash: 'h', savedAt: '2026-01-01T00:00:00Z', irJson, registeredRemotely,
});
const signed = JSON.stringify({ signed_by: { user_id: 'u', display_name: 'U' } });

describe('uploadEligibility', () => {
  it('is registered only when signed AND registered online', () => {
    expect(uploadEligibility(model(signed, true))).toBe('registered');
    expect(uploadEligibility(model(signed, false))).toBe('unregistered');
  });

  it('is unsigned when signed_by is null, missing, or the IR is unreadable', () => {
    expect(uploadEligibility(model('{"signed_by":null}', true))).toBe('unsigned');
    expect(uploadEligibility(model('{}', true))).toBe('unsigned');
    expect(uploadEligibility(model('not json', true))).toBe('unsigned');
  });
});

describe('validateModelCount', () => {
  it('accepts 2..20 and explains anything else', () => {
    expect(validateModelCount(2)).toBeNull();
    expect(validateModelCount(20)).toBeNull();
    expect(validateModelCount(1)).toMatch(/at least 2/);
    expect(validateModelCount(0)).toMatch(/at least 2/);
    expect(validateModelCount(21)).toMatch(/at most 20/);
  });
});

describe('describeTournamentError', () => {
  it('turns an invalid-model rejection into advice', () => {
    expect(describeTournamentError('model abc is invalid: root must output a selector')).toMatch(/AI Builder/);
  });

  it('never shows the engine\'s English detail: a known cause is translated, the rest is generic', () => {
    expect(describeTournamentError('database error: no such table')).toMatch(/database is not available/);
    expect(describeTournamentError('database is unavailable')).toBe('The tournament could not be completed.');
    expect(describeTournamentError(new Error('boom'))).toBe('The tournament could not be completed.');
  });
});

describe('series settings validation', () => {
  it('parses only whole numbers', () => {
    expect(parseWholeNumber(' 12 ')).toBe(12);
    for (const raw of ['', '1.5', '-3', '1e2', 'ten']) expect(parseWholeNumber(raw)).toBeNull();
  });

  it('accepts 10 to 100 games per pairing', () => {
    expect(validateGamesPerPairing('10')).toBeNull();
    expect(validateGamesPerPairing('100')).toBeNull();
    for (const raw of ['9', '101', '', '12.5']) expect(validateGamesPerPairing(raw)).toMatch(/from 10 to 100/);
  });

  it('accepts an absence timeout of 1 to 1440 minutes', () => {
    expect(validateAbsenceTimeout('1')).toBeNull();
    expect(validateAbsenceTimeout('1440')).toBeNull();
    for (const raw of ['0', '1441', '']) expect(validateAbsenceTimeout(raw)).toMatch(/from 1 to 1440/);
  });
});
