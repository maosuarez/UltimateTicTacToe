// myAgents.ts — the "My Agents" list for the signed-in account (pure).
//
// The local model library is per DEVICE (localStorage), not per account, and
// its `registeredRemotely` flag only says the model was registered from this
// device by whoever was signed in then. So the list is rebuilt for the current
// account from two sources:
// - local models signed by this account (or unsigned drafts, never enterable);
// - models this account registered on the server (from any device), which are
//   enterable even when they are not saved here.
// Local models signed by another account are left out.

import type { CommunityModel, RetiredReason } from '@ultimate-tricki/types';
import type { LocalModel } from '@/types/localModel.types';
import { retirementOf } from '@/utils/irMigration';

export interface MyAgent {
  hash: string;
  name: string;
  /** Registered on the server by the current account: can enter online tournaments. */
  registered: boolean;
  /** Exact IR when the model is saved on this device; null when it only exists on the server. */
  irJson: string | null;
  source: 'device' | 'account';
  /** Why the model can no longer play; null when it can. */
  retired: RetiredReason | null;
}

/** `signed_by.user_id` of a serialized IR, or null when unsigned/unreadable. */
export function irSignerId(irJson: string): string | null {
  try {
    const ir: unknown = JSON.parse(irJson);
    if (typeof ir !== 'object' || ir === null || !('signed_by' in ir)) return null;
    const signer = ir.signed_by;
    if (typeof signer !== 'object' || signer === null || !('user_id' in signer)) return null;
    return typeof signer.user_id === 'string' ? signer.user_id : null;
  } catch {
    return null;
  }
}

export function buildMyAgents(
  local: readonly LocalModel[],
  registry: readonly CommunityModel[],
  currentUserId: string | null,
): MyAgent[] {
  const mineOnServer = new Set(
    registry.filter((m) => currentUserId !== null && m.creatorUserId === currentUserId).map((m) => m.modelHash),
  );

  const onDevice: MyAgent[] = local
    .filter((m) => {
      const signer = irSignerId(m.irJson);
      return signer === null || signer === currentUserId;
    })
    .map((m) => {
      const retired = retirementOf(m.irJson);
      return {
        hash: m.hash,
        name: m.name,
        // The server registry is the truth for the current account.
        registered: retired === null && mineOnServer.has(m.hash),
        irJson: m.irJson,
        source: 'device',
        retired,
      };
    });

  const onDeviceHashes = new Set(onDevice.map((m) => m.hash));
  const accountOnly: MyAgent[] = registry
    .filter((m) => mineOnServer.has(m.modelHash) && !onDeviceHashes.has(m.modelHash))
    .map((m) => ({ hash: m.modelHash, name: m.name, registered: true, irJson: null, source: 'account', retired: null }));

  return [...onDevice, ...accountOnly];
}
