import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IrModel } from '@ultimate-tricki/types';
import { hashIrJson, serializeIr } from '@/utils/aiModelHash';

const registerModel = vi.fn();
vi.mock('@/services/supabase.service', () => ({
  supabaseService: { models: { registerModel: (...args: unknown[]) => registerModel(...args) } },
}));

import { localModelsService } from '@/services/localModels.service';
import { useLocalModelsStore } from '@/stores/localModelsStore';

const memory = new Map<string, string>();
const fakeStorage = {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
};

const ir = (name = 'My AI'): IrModel => ({
  version: 1,
  name,
  signed_by: { user_id: 'u1', display_name: 'Ana' },
  root: 'r',
  nodes: [{ id: 'r', type: 'random_move' }],
  edges: [],
});

const retiredIrJson = JSON.stringify({ version: 1, name: 'old', signed_by: null, root: 'r', nodes: [{ id: 'r', type: 'minimax', depth: 3 }], edges: [] });

const store = () => useLocalModelsStore.getState();

beforeEach(() => {
  memory.clear();
  vi.stubGlobal('localStorage', fakeStorage);
  registerModel.mockReset();
  store().load();
});

describe('localModels service', () => {
  const entry = (id: string, savedAt: string) => ({
    id, name: id, hash: id, savedAt, irJson: '{}', registeredRemotely: false,
  });

  it('lists newest first and replaces entries with the same id', () => {
    localModelsService.save(entry('a', '2026-01-01T00:00:00.000Z'));
    localModelsService.save(entry('b', '2026-02-01T00:00:00.000Z'));
    localModelsService.save({ ...entry('a', '2026-01-01T00:00:00.000Z'), registeredRemotely: true });
    expect(localModelsService.list().map((m) => m.id)).toEqual(['b', 'a']);
    expect(localModelsService.get('a')?.registeredRemotely).toBe(true);
    expect(localModelsService.get('zzz')).toBeNull();
  });

  it('keeps a model with a removed block, byte for byte (spec "Model with a removed block")', () => {
    const old = { ...entry('old', '2026-01-01T00:00:00.000Z'), irJson: retiredIrJson };
    localModelsService.save(old);
    store().load();
    expect(store().models).toEqual([old]);
  });

  it('deletes by id', () => {
    localModelsService.save(entry('a', '2026-01-01T00:00:00.000Z'));
    localModelsService.delete('a');
    expect(localModelsService.list()).toEqual([]);
  });

  it('treats corrupted or malformed storage as an empty library', () => {
    memory.set('tricki-local-models', '{not json');
    expect(localModelsService.list()).toEqual([]);
    memory.set('tricki-local-models', JSON.stringify([{ id: 1 }, entry('ok', '2026-01-01T00:00:00.000Z')]));
    expect(localModelsService.list().map((m) => m.id)).toEqual(['ok']);
  });

  it('propagates a storage write failure instead of pretending the save worked', () => {
    vi.stubGlobal('localStorage', {
      ...fakeStorage,
      setItem: () => { throw new Error('QuotaExceededError'); },
    });
    expect(() => localModelsService.save(entry('a', '2026-01-01T00:00:00.000Z'))).toThrow('QuotaExceededError');
  });
});

describe('localModelsStore.saveModel', () => {
  it('registers, verifies the hash and stores the model as registered', async () => {
    const model = ir();
    const json = serializeIr(model);
    const hash = await hashIrJson(json);
    registerModel.mockResolvedValue({ modelHash: hash, registeredAt: '2026-09-21T00:00:00Z' });

    const outcome = await store().saveModel(model);

    expect(registerModel).toHaveBeenCalledWith(json, 'My AI');
    expect(outcome.status).toBe('registered');
    expect(store().models).toHaveLength(1);
    expect(store().models[0]).toMatchObject({ id: hash, hash, irJson: json, registeredRemotely: true, name: 'My AI' });
    expect(localModelsService.get(hash)?.registeredRemotely).toBe(true);
  });

  it('keeps the model locally as NOT registered when the server is unreachable', async () => {
    registerModel.mockRejectedValue({ code: 'UNKNOWN', message: 'Failed to fetch', details: null, hint: null });

    const outcome = await store().saveModel(ir());

    expect(outcome).toMatchObject({ status: 'local_only', reason: 'No connection. Check your network and try again.' });
    expect(store().models).toHaveLength(1);
    expect(store().models[0].registeredRemotely).toBe(false);
  });

  it('translates server rejection codes into readable reasons', async () => {
    registerModel.mockRejectedValue({ code: 'P0001', message: 'SIGNER_MISMATCH', details: null, hint: null });
    const outcome = await store().saveModel(ir());
    expect(outcome.status).toBe('local_only');
    if (outcome.status === 'local_only') expect(outcome.reason).toMatch(/different account/);
  });

  it('treats a server hash that differs from the local hash as an error, never as registered', async () => {
    registerModel.mockResolvedValue({ modelHash: 'f'.repeat(64), registeredAt: '2026-09-21T00:00:00Z' });

    const outcome = await store().saveModel(ir());

    expect(outcome).toMatchObject({ status: 'local_only' });
    expect(store().models[0].registeredRemotely).toBe(false);
  });

  it('does not call the server when the storage write fails first', async () => {
    vi.stubGlobal('localStorage', { ...fakeStorage, setItem: () => { throw new Error('QuotaExceededError'); } });
    await expect(store().saveModel(ir())).rejects.toThrow('QuotaExceededError');
    expect(registerModel).not.toHaveBeenCalled();
  });

  it('is idempotent: saving an already registered model changes nothing and skips the server', async () => {
    const model = ir();
    registerModel.mockResolvedValue({ modelHash: await hashIrJson(serializeIr(model)), registeredAt: 'x' });
    await store().saveModel(model);
    registerModel.mockClear();

    const again = await store().saveModel(model);

    expect(again.status).toBe('registered');
    expect(registerModel).not.toHaveBeenCalled();
    expect(store().models).toHaveLength(1);
  });

  it('a changed model is a new entry (new hash)', async () => {
    registerModel.mockRejectedValue({ code: 'UNKNOWN', message: 'offline', details: null, hint: null });
    await store().saveModel(ir('A'));
    await store().saveModel(ir('B'));
    expect(store().models.map((m) => m.name).sort()).toEqual(['A', 'B']);
  });
});

describe('localModelsStore.retryRegistration', () => {
  it('registers a previously local-only model', async () => {
    registerModel.mockRejectedValueOnce({ code: 'UNKNOWN', message: 'offline', details: null, hint: null });
    const first = await store().saveModel(ir());
    registerModel.mockResolvedValueOnce({ modelHash: first.model.hash, registeredAt: 'x' });

    const retry = await store().retryRegistration(first.model.id);

    expect(retry.status).toBe('registered');
    expect(store().models[0].registeredRemotely).toBe(true);
  });

  it('rejects an unknown id', async () => {
    await expect(store().retryRegistration('nope')).rejects.toThrow(/Unknown local model/);
  });
});

describe('localModelsStore.remove', () => {
  it('drops the model from the library', async () => {
    registerModel.mockRejectedValue({ code: 'UNKNOWN', message: 'offline', details: null, hint: null });
    const { model } = await store().saveModel(ir());
    store().remove(model.id);
    expect(store().models).toEqual([]);
  });
});

describe('localModelsStore with a retired model', () => {
  it('refuses to register it without calling the server', async () => {
    localModelsService.save({ id: 'old', name: 'old', hash: 'old', savedAt: '2026-01-01T00:00:00.000Z', irJson: retiredIrJson, registeredRemotely: false });
    await expect(store().retryRegistration('old')).resolves.toMatchObject({ status: 'local_only', reason: expect.stringMatching(/retired/) });
    expect(registerModel).not.toHaveBeenCalled();
  });
});
