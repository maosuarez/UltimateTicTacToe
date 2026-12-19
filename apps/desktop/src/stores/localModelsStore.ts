// localModelsStore.ts — the device-local library of saved custom AI models and
// the save flow that fills it: hash the signed IR, keep a local copy, register
// it with the server, then mark it registered.
//
// Failure semantics: the local copy is written FIRST, so a model is never lost.
// If registration fails (offline, rejected, or the server hash differs from the
// local one) the model stays in the library with `registeredRemotely: false`
// and the outcome says why; `retryRegistration` tries again. A model is only
// ever flagged registered after the server returned the identical hash.

import { readableError } from '@/utils/readableError';
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { IrModel, RegisterModelErrorCode } from '@ultimate-tricki/types';
import type { LocalModel } from '@/types/localModel.types';
import { supabaseService } from '@/services/supabase.service';
import { localModelsService } from '@/services/localModels.service';
import { hashIrJson, serializeIr } from '@/utils/aiModelHash';
import { retirementOf } from '@/utils/irMigration';

export type SaveModelOutcome =
  | { status: 'registered'; model: LocalModel }
  | { status: 'local_only'; model: LocalModel; reason: string };

const RETIRED_TEXT = 'This model was retired, so it cannot be registered.';

const REGISTER_ERROR_TEXT: Record<RegisterModelErrorCode, string> = {
  NOT_AUTHENTICATED: 'You are not signed in.',
  SIGNER_MISMATCH: 'This model was signed by a different account than the one you are using now.',
  MODEL_ALREADY_REGISTERED: 'Another account already registered this exact model.',
  MODEL_TOO_LARGE: 'The model is too large to register.',
  INVALID_MODEL: 'The server rejected the model as invalid.',
  UNSUPPORTED_BLOCK: 'This model uses a block that was removed (a black box), so it cannot be registered. Rebuild it from glass-box blocks.',
  MODEL_RETIRED: RETIRED_TEXT,
};

function isRegisterErrorCode(message: string): message is RegisterModelErrorCode {
  return Object.prototype.hasOwnProperty.call(REGISTER_ERROR_TEXT, message);
}

function describeRegisterError(err: unknown): string {
  const message = err !== null && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
    ? err.message
    : String(err);
  return isRegisterErrorCode(message) ? REGISTER_ERROR_TEXT[message] : readableError(err);
}

interface LocalModelsState {
  /** Newest first. */
  models: LocalModel[];
  /** Re-reads the library from storage. */
  load(): void;
  /** `ir` must already carry `signed_by`. Saves locally, then registers with the server. */
  saveModel(ir: IrModel): Promise<SaveModelOutcome>;
  /** Registers a model that is saved locally but not yet registered. */
  retryRegistration(id: string): Promise<SaveModelOutcome>;
  remove(id: string): void;
}

export const useLocalModelsStore = create<LocalModelsState>()(
  devtools(
    (set) => {
      const refresh = (): void => set({ models: localModelsService.list() });

      async function register(model: LocalModel): Promise<SaveModelOutcome> {
        if (retirementOf(model.irJson) !== null) return { status: 'local_only', model, reason: RETIRED_TEXT };
        try {
          const result = await supabaseService.models.registerModel(model.irJson, model.name);
          if (result.modelHash !== model.hash) {
            return {
              status: 'local_only',
              model,
              reason: 'The server computed a different hash for this model, so it was not registered.',
            };
          }
          const registered: LocalModel = { ...model, registeredRemotely: true };
          localModelsService.save(registered);
          refresh();
          return { status: 'registered', model: registered };
        } catch (err) {
          return { status: 'local_only', model, reason: describeRegisterError(err) };
        }
      }

      return {
        models: localModelsService.list(),

        load: refresh,

        saveModel: async (ir) => {
          const irJson = serializeIr(ir);
          const hash = await hashIrJson(irJson);
          let model = localModelsService.get(hash);
          if (model === null) {
            model = { id: hash, name: ir.name, hash, savedAt: new Date().toISOString(), irJson, registeredRemotely: false };
            localModelsService.save(model);
            refresh();
          }
          return model.registeredRemotely ? { status: 'registered', model } : register(model);
        },

        retryRegistration: async (id) => {
          const model = localModelsService.get(id);
          if (model === null) throw new Error(`Unknown local model: ${id}`);
          return model.registeredRemotely ? { status: 'registered', model } : register(model);
        },

        remove: (id) => {
          localModelsService.delete(id);
          refresh();
        },
      };
    },
    { name: 'LocalModelsStore' },
  ),
);
