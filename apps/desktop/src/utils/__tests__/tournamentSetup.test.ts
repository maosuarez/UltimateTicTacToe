import { describe, expect, it } from 'vitest';
import type { LocalModel } from '@/types/localModel.types';
import { describeTournamentError, uploadEligibility, validateModelCount } from '@/utils/tournamentSetup';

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

  it('keeps the reason for other rejections, string or Error', () => {
    expect(describeTournamentError('database is unavailable')).toMatch(/database is unavailable/);
    expect(describeTournamentError(new Error('boom'))).toMatch(/boom/);
  });
});
