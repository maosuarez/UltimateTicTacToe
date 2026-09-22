// useLocalModels.ts — read access to the device-local model library
// (see localModelsStore). Each entry carries `irJson` (exact signed IR to pass
// to Rust / the server), `hash`, and `registeredRemotely`.

import { useEffect } from 'react';
import type { LocalModel } from '@/types/localModel.types';
import { useLocalModelsStore } from '@/stores/localModelsStore';
import type { SaveModelOutcome } from '@/stores/localModelsStore';

export function useLocalModels(): {
  models: LocalModel[];
  retryRegistration: (id: string) => Promise<SaveModelOutcome>;
  remove: (id: string) => void;
} {
  const models = useLocalModelsStore((s) => s.models);
  const retryRegistration = useLocalModelsStore((s) => s.retryRegistration);
  const remove = useLocalModelsStore((s) => s.remove);
  const load = useLocalModelsStore((s) => s.load);

  // Pick up changes made since the store was created (e.g. another window).
  useEffect(load, [load]);

  return { models, retryRegistration, remove };
}
