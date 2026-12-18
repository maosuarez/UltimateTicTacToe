import { describe, expect, it } from 'vitest';
import type { CommunityModel } from '@ultimate-tricki/types';
import type { LocalModel } from '@/types/localModel.types';
import { buildMyAgents, irSignerId } from '@/utils/myAgents';

const local = (hash: string, signer: string | null, registeredRemotely = true): LocalModel => ({
  id: hash, name: `L-${hash}`, hash, savedAt: '', registeredRemotely,
  irJson: JSON.stringify({ name: `L-${hash}`, signed_by: signer === null ? null : { user_id: signer, display_name: signer } }),
});
const remote = (hash: string, owner: string): CommunityModel => ({
  modelHash: hash, name: `R-${hash}`, creatorUserId: owner, creatorName: owner, registeredAt: '', status: 'active', retiredReason: null,
});

describe('buildMyAgents', () => {
  const device = [local('a', 'mao'), local('b', 'claude'), local('c', null, false)];
  const registry = [remote('a', 'mao'), remote('b', 'claude'), remote('d', 'claude')];

  it('shows only this account: its device models, drafts, and models registered from other devices', () => {
    expect(buildMyAgents(device, registry, 'claude')).toEqual([
      { hash: 'b', name: 'L-b', registered: true, irJson: device[1].irJson, source: 'device', retired: null },
      { hash: 'c', name: 'L-c', registered: false, irJson: device[2].irJson, source: 'device', retired: null },
      { hash: 'd', name: 'R-d', registered: true, irJson: null, source: 'account', retired: null },
    ]);
  });

  it('trusts the server registry, not the per-device registeredRemotely flag', () => {
    const agents = buildMyAgents([local('a', 'mao', true)], [], 'mao');
    expect(agents[0].registered).toBe(false);
  });

  it('keeps a retired model listed, with the reason, but never enterable', () => {
    const old = { ...local('a', 'mao'), irJson: JSON.stringify({ version: 1, signed_by: { user_id: 'mao' }, nodes: [{ id: 'r', type: 'minimax' }] }) };
    expect(buildMyAgents([old], registry, 'mao')).toEqual([
      expect.objectContaining({ hash: 'a', registered: false, retired: { code: 'removed_block', block: 'minimax' } }),
    ]);
  });

  it('signed out: only unsigned drafts', () => {
    expect(buildMyAgents(device, registry, null).map((a) => a.hash)).toEqual(['c']);
  });
});

describe('irSignerId', () => {
  it('reads signed_by.user_id and tolerates bad input', () => {
    expect(irSignerId('{"signed_by":{"user_id":"u"}}')).toBe('u');
    expect(irSignerId('{"signed_by":null}')).toBeNull();
    expect(irSignerId('nope')).toBeNull();
  });
});
