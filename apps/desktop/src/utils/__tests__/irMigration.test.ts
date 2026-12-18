// Runs the shared vectors in /test-vectors/ir/migrations/ (also run by the Rust
// suite, agents/ir.rs `shared_migration_vectors`): both must give the same output.
import { describe, expect, it } from 'vitest';
import { IR_VERSION, irNodeMinVersion } from '@ultimate-tricki/types';
import type { IrModel } from '@ultimate-tricki/types';
import en from '@/locales/en.json';
import { migrateIr, retirementOf } from '@/utils/irMigration';

interface MigrationVector {
  ir: { version: number } & Record<string, unknown>;
  expect: { migrated: unknown } | { retired: string };
}
interface IrVector {
  ir: IrModel & Record<string, unknown>;
  expect: { valid: boolean };
}

const migrations = Object.entries(
  import.meta.glob<MigrationVector>('../../../../../test-vectors/ir/migrations/*.json', { eager: true, import: 'default' }),
);
const valid = Object.entries(
  import.meta.glob<IrVector>('../../../../../test-vectors/ir/*.json', { eager: true, import: 'default' }),
).filter(([, v]) => v.expect.valid);

describe('migrateIr', () => {
  it('finds the vectors', () => {
    expect(migrations.length).toBeGreaterThanOrEqual(5);
    expect(valid.length).toBeGreaterThan(0);
  });

  it.each(migrations)('%s', (_path, vector) => {
    const result = migrateIr(vector.ir);
    if ('migrated' in vector.expect) {
      expect(result).toEqual({ ok: true, ir: vector.expect.migrated });
    } else {
      if (result.ok) throw new Error('expected a retired model');
      const { retired } = result;
      const text = retired.code === 'removed_block' ? `uses removed block ${retired.block}` : `uses unsupported IR version ${retired.version}`;
      expect(text).toBe(vector.expect.retired);
    }
  });

  it.each(valid)('%s migrates from every version that supports it', (_path, { ir }) => {
    const lowest = Math.max(...ir.nodes.map((n) => irNodeMinVersion(n.type)));
    for (let version = lowest; version <= IR_VERSION; version++) {
      expect(migrateIr({ ...ir, version })).toEqual({ ok: true, ir: { ...ir, version: IR_VERSION } });
    }
  });
});

describe('retirementOf', () => {
  it('names the removed block, worded as the spec asks', () => {
    const irJson = JSON.stringify({ version: 1, nodes: [{ id: 'r', type: 'minimax' }] });
    expect(retirementOf(irJson)).toEqual({ code: 'removed_block', block: 'minimax' });
    expect(en.retiredModel.removedBlock.replace('{{block}}', 'minimax')).toBe('uses removed block minimax');
  });

  it('does not call an unreadable entry retired', () => {
    for (const bad of ['{nope', 'null', '{}']) expect(retirementOf(bad)).toBeNull();
  });
});
