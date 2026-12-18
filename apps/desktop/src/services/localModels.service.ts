// localModels.service.ts — device-local library of saved custom AI models.
// Persisted as one JSON array in localStorage under 'tricki-local-models', the
// same mechanism as settingsStore ('tricki-settings'); the app has no fs/store
// plugin, and a model is a few KB. Pure transport: no store access, no hashing.
// Only the user deletes a model: one that stops being supported is retired
// (utils/irMigration.ts), never dropped from storage.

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
};
