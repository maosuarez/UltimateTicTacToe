// seedTournamentModels.ts — dev-only helper that saves TOURNAMENT_SEED_MODELS
// into the local model library through the real builder save flow (compile,
// sign with the current user, hash, local copy, server registration).
// Not imported by the app; run it from the dev webview console:
//   const m = await import('/src/dev/seedTournamentModels.ts'); await m.seedTournamentModels();

import { useAiBuilderStore } from '@/stores/aiBuilderStore';
import { saveCurrentModel } from '@/hooks/useSaveModel';
import type { SaveStatus } from '@/hooks/useSaveModel';
import { TOURNAMENT_SEED_MODELS } from './tournamentSeedModels';

export interface SeedResult {
  name: string;
  status: SaveStatus;
}

/** Saves every seed model; the builder canvas is cleared afterwards. */
export async function seedTournamentModels(): Promise<SeedResult[]> {
  const results: SeedResult[] = [];
  for (const ir of TOURNAMENT_SEED_MODELS) {
    useAiBuilderStore.getState().loadFromIr(ir);
    results.push({ name: ir.name, status: await saveCurrentModel() });
  }
  useAiBuilderStore.getState().reset();
  return results;
}
