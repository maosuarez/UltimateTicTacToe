import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hashIrJson } from '@/utils/aiModelHash';
import { composedGraph } from '@/utils/__tests__/aiBuilderFixtures';

const registerModel = vi.fn();
vi.mock('@/services/supabase.service', () => ({
  supabaseService: { models: { registerModel: (...args: unknown[]) => registerModel(...args) } },
}));

import { canvasKey, retryModelRegistration, saveCurrentModel, visibleStatus } from '@/hooks/useSaveModel';
import type { StatusResult } from '@/hooks/useSaveModel';
import { useAiBuilderStore } from '@/stores/aiBuilderStore';
import { useLocalModelsStore } from '@/stores/localModelsStore';
import { useUserStore } from '@/stores/userStore';

const memory = new Map<string, string>();
const fakeStorage = {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
};

const session = (userId: string, isAnonymous = false) => ({
  userId, email: isAnonymous ? '' : 'a@b.c', accessToken: 't', refreshToken: 'r', expiresAt: 0, isAnonymous,
});

/** A valid canvas: a Sieve with a rule and three tie-break scorers, wired to Model Output. */
function loadValidCanvas(name = 'Test AI'): void {
  const g = composedGraph();
  useAiBuilderStore.setState({ nodes: g.nodes, edges: g.edges, modelName: name });
}

beforeEach(() => {
  memory.clear();
  vi.stubGlobal('localStorage', fakeStorage);
  registerModel.mockReset();
  useLocalModelsStore.getState().load();
  useAiBuilderStore.getState().reset();
  useUserStore.setState({ session: null, profile: null, isGuest: false, guestName: null });
});

describe('saveCurrentModel', () => {
  it('blocks with a sign-in message and touches neither storage nor server when there is no session', async () => {
    loadValidCanvas();
    const status = await saveCurrentModel();
    expect(status).toMatchObject({ kind: 'blocked' });
    expect(status.kind === 'blocked' && status.message).toMatch(/Sign in/);
    expect(registerModel).not.toHaveBeenCalled();
    expect(useLocalModelsStore.getState().models).toEqual([]);
  });

  it('blocks while the profile is still loading', async () => {
    loadValidCanvas();
    useUserStore.setState({ session: session('u1') });
    const status = await saveCurrentModel();
    expect(status.kind === 'blocked' && status.message).toMatch(/profile is still loading/);
  });

  it('blocks with the first compile error when the canvas is invalid', async () => {
    useUserStore.setState({ session: session('u1', true), guestName: 'Guest_AB12CD' });
    const status = await saveCurrentModel();
    expect(status).toMatchObject({ kind: 'blocked' });
    expect(registerModel).not.toHaveBeenCalled();
  });

  it('signs with the session user, registers the exact hashed bytes and stores the model as registered', async () => {
    loadValidCanvas();
    useUserStore.setState({ session: session('u1'), guestName: null, profile: {
      id: 'u1', username: 'ana', displayName: 'Ana', avatarUrl: null, countryCode: null, bio: null,
      rating: 1200, createdAt: '', updatedAt: '',
    } });
    registerModel.mockImplementation(async (irJson: string) => ({
      modelHash: await hashIrJson(irJson),
      registeredAt: '2026-09-21T00:00:00Z',
    }));

    const status = await saveCurrentModel();

    expect(status).toEqual({ kind: 'registered', modelName: 'Test AI' });
    const [irJson, name] = registerModel.mock.calls[0];
    expect(name).toBe('Test AI');
    expect(JSON.parse(irJson).signed_by).toEqual({ user_id: 'u1', display_name: 'Ana' });
    const [saved] = useLocalModelsStore.getState().models;
    expect(saved.irJson).toBe(irJson);
    expect(saved.hash).toBe(await hashIrJson(irJson));
    expect(saved.registeredRemotely).toBe(true);
  });

  it('lets a guest (anonymous auth user) sign and save', async () => {
    loadValidCanvas();
    useUserStore.setState({ session: session('g1', true), isGuest: true, guestName: 'Guest_AB12CD' });
    registerModel.mockImplementation(async (irJson: string) => ({ modelHash: await hashIrJson(irJson), registeredAt: 'x' }));

    const status = await saveCurrentModel();

    expect(status.kind).toBe('registered');
    expect(JSON.parse(registerModel.mock.calls[0][0]).signed_by).toEqual({ user_id: 'g1', display_name: 'Guest_AB12CD' });
  });

  it('reports local_only (never registered) when the server call fails, and a retry can complete it', async () => {
    loadValidCanvas();
    useUserStore.setState({ session: session('g1', true), guestName: 'Guest_AB12CD' });
    registerModel.mockRejectedValueOnce({ code: 'UNKNOWN', message: 'Failed to fetch', details: null, hint: null });

    const status = await saveCurrentModel();

    expect(status).toMatchObject({ kind: 'local_only', reason: 'No connection. Check your network and try again.' });
    expect(useLocalModelsStore.getState().models[0].registeredRemotely).toBe(false);

    if (status.kind !== 'local_only') throw new Error('unreachable');
    registerModel.mockImplementationOnce(async (irJson: string) => ({ modelHash: await hashIrJson(irJson), registeredAt: 'x' }));
    expect(await retryModelRegistration(status.modelId)).toEqual({ kind: 'registered', modelName: 'Test AI' });
    expect(useLocalModelsStore.getState().models[0].registeredRemotely).toBe(true);
  });

  it('explains a server refusal of a removed black-box block (UNSUPPORTED_BLOCK)', async () => {
    loadValidCanvas();
    useUserStore.setState({ session: session('g1', true), guestName: 'Guest_AB12CD' });
    registerModel.mockRejectedValueOnce({ code: 'P0001', message: 'UNSUPPORTED_BLOCK', details: null, hint: null });

    const status = await saveCurrentModel();

    expect(status.kind).toBe('local_only');
    expect(status.kind === 'local_only' && status.reason).toMatch(/removed \(a black box\)/);
    expect(useLocalModelsStore.getState().models[0].registeredRemotely).toBe(false);
  });

  it('reports failed when local storage rejects the write', async () => {
    loadValidCanvas();
    useUserStore.setState({ session: session('g1', true), guestName: 'Guest_AB12CD' });
    vi.stubGlobal('localStorage', { ...fakeStorage, setItem: () => { throw new Error('QuotaExceededError'); } });

    const status = await saveCurrentModel();

    expect(status).toEqual({ kind: 'failed', message: 'QuotaExceededError', error: 'errors.generic' });
    expect(registerModel).not.toHaveBeenCalled();
  });
});

describe('canvasKey / visibleStatus', () => {
  const registered: StatusResult['status'] = { kind: 'registered', modelName: 'Test AI' };

  it('keeps a finished save visible while the canvas is unchanged', () => {
    loadValidCanvas();
    const key = canvasKey(useAiBuilderStore.getState());
    expect(visibleStatus({ status: registered, key }, key)).toBe(registered);
  });

  it('hides a finished save once blocks, params, wiring or the name change', () => {
    loadValidCanvas();
    const key = canvasKey(useAiBuilderStore.getState());
    const result = { status: registered, key };

    useAiBuilderStore.getState().setModelName('Renamed');
    expect(visibleStatus(result, canvasKey(useAiBuilderStore.getState())).kind).toBe('idle');

    loadValidCanvas();
    useAiBuilderStore.getState().addNode('random_move', { x: 0, y: 0 });
    expect(visibleStatus(result, canvasKey(useAiBuilderStore.getState())).kind).toBe('idle');

    loadValidCanvas();
    useAiBuilderStore.getState().reset();
    expect(visibleStatus(result, canvasKey(useAiBuilderStore.getState())).kind).toBe('idle');
  });

  it('ignores moving or selecting a block', () => {
    loadValidCanvas();
    const key = canvasKey(useAiBuilderStore.getState());
    const id = useAiBuilderStore.getState().nodes[0].id;
    useAiBuilderStore.getState().setNodePosition(id, { x: 999, y: 999 });
    useAiBuilderStore.getState().setNodeSelected(id, true);
    expect(canvasKey(useAiBuilderStore.getState())).toBe(key);
  });

  it('always shows a save in flight', () => {
    expect(visibleStatus({ status: { kind: 'saving' }, key: 'old' }, 'new')).toEqual({ kind: 'saving' });
  });
});
