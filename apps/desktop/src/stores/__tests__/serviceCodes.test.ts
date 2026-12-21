import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IrModel } from '@ultimate-tricki/types';
import en from '@/locales/en.json';
import es from '@/locales/es.json';
import i18n, { setAppLanguage } from '@/services/i18n';

const registerModel = vi.fn();
vi.mock('@/services/supabase.service', () => ({
  supabaseService: { models: { registerModel: (...args: unknown[]) => registerModel(...args) } },
}));

import { useLocalModelsStore } from '@/stores/localModelsStore';
import { describeBuildError, describeSubmitError } from '@/utils/tournamentResultsUpload';
import { describeOnlineTournamentError, onlineErrorCode } from '@/utils/tournamentSetup';
import { errorKeyOf, ERROR_KEYS } from '@/utils/errorMessage';

const memory = new Map<string, string>();
const ir: IrModel = { version: 1, name: 'My AI', signed_by: { user_id: 'u1', display_name: 'Ana' }, root: 'r', nodes: [{ id: 'r', type: 'random_move' }], edges: [] };

beforeEach(() => {
  memory.clear();
  vi.stubGlobal('localStorage', { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v), removeItem: (k: string) => void memory.delete(k) });
  registerModel.mockReset();
  useLocalModelsStore.getState().load();
});
afterEach(() => setAppLanguage('en'));

/** The same code must read differently in the two languages and never leak the code itself. */
async function inBothLanguages(read: () => string, code: string): Promise<void> {
  await setAppLanguage('en');
  const english = read();
  await setAppLanguage('es');
  const spanish = read();
  expect(spanish, code).not.toBe(english);
  for (const text of [english, spanish]) {
    expect(text, code).not.toBe('');
    expect(text, code).not.toContain(code);
    expect(text, code).not.toMatch(/^[a-z]+(\.[a-zA-Z_]+)+$/);
  }
}

describe('online tournament codes', () => {
  const codes = Object.keys(en.tournamentErrors.online);
  it('has the same codes in both languages', () => {
    expect(Object.keys(es.tournamentErrors.online).sort()).toEqual([...codes].sort());
  });
  it.each(codes)('%s is translated and recognised', async (code) => {
    expect(onlineErrorCode({ message: code })).toBe(code);
    await inBothLanguages(() => describeOnlineTournamentError({ code: 'P0001', message: code }), code);
  });
  it('anything else becomes a generic message, never the raw text', async () => {
    await setAppLanguage('es');
    expect(describeOnlineTournamentError({ code: '42501', message: 'new row violates row-level security policy' })).toBe(es.errors.generic);
  });
});

describe('results upload codes', () => {
  it.each(['NOT_AUTHENTICATED', 'INVALID_PAYLOAD', 'UNREGISTERED_MODEL', 'CREATOR_MISMATCH', 'TOURNAMENT_ALREADY_SUBMITTED'])('%s', async (code) => {
    await inBothLanguages(() => describeSubmitError({ code: 'P0001', message: code }), code);
  });
  it('build errors', async () => {
    await inBothLanguages(() => describeBuildError({ kind: 'cancelled' }), 'cancelled_code');
    await inBothLanguages(() => describeBuildError({ kind: 'unsigned_models', names: ['A'] }), 'unsigned_code');
    await inBothLanguages(() => describeBuildError({ kind: 'unregistered_models', names: ['A'] }), 'unregistered_code');
  });
});

describe('model registration codes', () => {
  it.each(['NOT_AUTHENTICATED', 'MODEL_TOO_LARGE', 'INVALID_MODEL', 'SIGNER_MISMATCH', 'MODEL_ALREADY_REGISTERED', 'UNSUPPORTED_BLOCK', 'MODEL_RETIRED'])('%s', async (code) => {
    registerModel.mockRejectedValue({ code: 'P0001', message: code });
    const reasonIn = async (lang: 'en' | 'es'): Promise<string> => {
      await setAppLanguage(lang);
      const outcome = await useLocalModelsStore.getState().saveModel(ir);
      if (outcome.status !== 'local_only') throw new Error('expected a local-only save');
      return outcome.reason;
    };
    const english = await reasonIn('en');
    const spanish = await reasonIn('es');
    expect(spanish).not.toBe(english);
    expect(`${english} ${spanish}`).not.toContain(code);
  });
});

describe('every error key', () => {
  it.each([...ERROR_KEYS])('%s exists in both languages', async (key) => {
    await setAppLanguage('es');
    expect(i18n.t(key)).not.toBe(key);
    await setAppLanguage('en');
    expect(i18n.t(key)).not.toBe(key);
  });
  it('Rust command messages become Spanish text, not their English', async () => {
    await setAppLanguage('es');
    for (const message of ['only .py files are supported', 'agent "x" not found: nope', 'failed to copy agent: denied', 'model a is invalid: bad']) {
      const text = i18n.t(errorKeyOf(new Error(message)));
      expect(text).not.toBe(message);
      expect(text).not.toMatch(/\b(only|not found|failed|invalid)\b/);
    }
  });
});
