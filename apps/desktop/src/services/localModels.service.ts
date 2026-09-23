// localModels.service.ts — device-local library of saved custom AI models.
// Persisted as one JSON array in localStorage under 'tricki-local-models', the
// same mechanism as settingsStore ('tricki-settings'); the app has no fs/store
// plugin, and a model is a few KB. Pure transport: no store access, no hashing.

import { REMOVED_IR_NODE_KINDS } from '@ultimate-tricki/types';
import type { LocalModel } from '@/types/localModel.types';

export const LOCAL_MODELS_KEY = 'tricki-local-models';

function isLocalModel(value: unknown): value is LocalModel {
  if (value === null || typeof value !== 'object') return false;
  const m = value as Record<string, unknown>;
  return (
    typeof m.id === 'string' &&
    typeof m.name === 'string' &&
    typeof m.hash === 'string' &&
    typeof m.savedAt === 'string' &&
    typeof m.irJson === 'string' &&
    typeof m.registeredRemotely === 'boolean'
  );
}

function readAll(): LocalModel[] {
  try {
    const raw = localStorage.getItem(LOCAL_MODELS_KEY);
    const parsed: unknown = raw === null ? [] : JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isLocalModel) : [];
  } catch {
    // Missing/blocked storage or corrupted JSON: behave as an empty library.
    return [];
  }
}

/** True when the saved IR contains a removed black-box block kind (minimax, flat_monte_carlo, win_or_block). */
function usesRemovedBlock(irJson: string): boolean {
  let parsed: unknown;
  try {
    parsed = JSON.parse(irJson);
  } catch {
    return false; // Unreadable entries are left alone; the library already reports them.
  }
  const nodes = typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>).nodes : undefined;
  if (!Array.isArray(nodes)) return false;
  return nodes.some((node: unknown) => {
    const type = typeof node === 'object' && node !== null ? (node as Record<string, unknown>).type : undefined;
    return REMOVED_IR_NODE_KINDS.some((kind) => kind === type);
  });
}

/** Throws when storage is full or unavailable, so callers never believe an unsaved model was saved. */
function writeAll(models: LocalModel[]): void {
  localStorage.setItem(LOCAL_MODELS_KEY, JSON.stringify(models));
}

export const localModelsService = {
  /** All saved models, newest first. */
  list(): LocalModel[] {
    return readAll().sort((a, b) => (a.savedAt < b.savedAt ? 1 : a.savedAt > b.savedAt ? -1 : 0));
  },

  get(id: string): LocalModel | null {
    return readAll().find((m) => m.id === id) ?? null;
  },

  /** Inserts the model, or replaces the entry with the same id. */
  save(model: LocalModel): void {
    writeAll([...readAll().filter((m) => m.id !== model.id), model]);
  },

  delete(id: string): void {
    writeAll(readAll().filter((m) => m.id !== id));
  },

  /**
   * Permanently drops saved models that use a removed black-box block and
   * rewrites storage when anything was dropped (openspec change
   * ai-builder-glass-box-strategy). Returns how many were dropped. Never
   * throws: a storage failure leaves the library as it was.
   */
  purgeUnsupported(): number {
    const all = readAll();
    const kept = all.filter((m) => !usesRemovedBlock(m.irJson));
    const dropped = all.length - kept.length;
    if (dropped > 0) {
      try {
        writeAll(kept);
      } catch {
        return 0;
      }
    }
    return dropped;
  },
};
