import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { compileGraphToIr } from '@/utils/aiBuilderCompile';
import { irToBuilderGraph } from '@/utils/aiBuilderGraph';
import { hashIrJson, serializeIr } from '@/utils/aiModelHash';
import { TOURNAMENT_SEED_MODELS } from '@/dev/tournamentSeedModels';

const FIXTURE = fileURLToPath(new URL('../../../src-tauri/tests/fixtures/tournament_seed_models.json', import.meta.url));
const byId = <T extends { id: string }>(xs: readonly T[]): T[] => [...xs].sort((a, b) => a.id.localeCompare(b.id));
const edgeKey = (e: { from: string; to: string; to_port: string }): string => `${e.from}>${e.to}.${e.to_port}`;

describe('tournament seed models', () => {
  it('has ten models with distinct names', () => {
    expect(TOURNAMENT_SEED_MODELS).toHaveLength(10);
    expect(new Set(TOURNAMENT_SEED_MODELS.map((m) => m.name)).size).toBe(10);
  });

  it.each(TOURNAMENT_SEED_MODELS.map((m) => [m.name, m] as const))('%s round-trips through the builder unchanged', (_name, model) => {
    const result = compileGraphToIr(irToBuilderGraph(model), { name: model.name, signedBy: null });
    if (!result.ok) throw new Error(JSON.stringify(result.errors));
    expect(result.ir.version).toBe(model.version);
    expect(result.ir.root).toBe(model.root);
    expect(byId(result.ir.nodes)).toEqual(byId(model.nodes));
    expect(result.ir.edges.map(edgeKey).sort()).toEqual(model.edges.map(edgeKey).sort());
  });

  it('produces ten distinct model hashes', async () => {
    const hashes = await Promise.all(TOURNAMENT_SEED_MODELS.map((m) => hashIrJson(serializeIr(m))));
    expect(new Set(hashes).size).toBe(10);
  });

  it('matches the native test fixture (UPDATE_SEED_FIXTURE=1 regenerates it)', () => {
    const json = `${JSON.stringify(TOURNAMENT_SEED_MODELS, null, 2)}\n`;
    if (process.env.UPDATE_SEED_FIXTURE === '1') writeFileSync(FIXTURE, json);
    expect(readFileSync(FIXTURE, 'utf8')).toBe(json);
  });
});
