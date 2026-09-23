// Runs the shared IR vectors in /test-vectors/ir/ (also run by the Rust suite,
// agents/ir.rs `shared_ir_vectors`) through the builder: a removed or unknown
// kind is caught before loading, everything else is loaded onto a canvas and
// compiled, so both validators must agree on every vector.

import { describe, expect, it } from 'vitest';
import type { IrModel } from '@ultimate-tricki/types';
import type { BuilderIssue } from '@/types/aiBuilder.types';
import { compileGraphToIr, unknownKindIssues } from '@/utils/aiBuilderCompile';
import { irToBuilderGraph } from '@/utils/aiBuilderGraph';

interface IrVector {
  description: string;
  ir: { name: string; nodes: unknown[] } & Record<string, unknown>;
  expect: { valid: true; warning?: string } | { valid: false; code: string; node?: string };
}

const files = import.meta.glob<IrVector>('../../../../../test-vectors/ir/*.json', { eager: true, import: 'default' });
const vectors = Object.entries(files).map(([path, vector]) => [path.split('/').pop() ?? path, vector] as const);

function validate(vector: IrVector): { ok: true; warnings: BuilderIssue[] } | { ok: false; errors: BuilderIssue[] } {
  const unknown = unknownKindIssues(vector.ir.nodes);
  if (unknown.length > 0) return { ok: false, errors: unknown };
  // Every node kind is known, so the vector's IR is an IrModel for the loader.
  const ir = vector.ir as unknown as IrModel;
  const result = compileGraphToIr(irToBuilderGraph(ir), { name: ir.name, signedBy: null });
  return result.ok ? { ok: true, warnings: result.warnings } : result;
}

describe('shared IR vectors', () => {
  it('finds the vectors', () => {
    expect(vectors.length).toBeGreaterThanOrEqual(10);
  });

  it.each(vectors)('%s', (_name, vector) => {
    const result = validate(vector);
    if (vector.expect.valid) {
      expect(result.ok, JSON.stringify(result)).toBe(true);
      const warning = vector.expect.warning;
      if (result.ok && warning !== undefined) expect(result.warnings.map((w) => w.code)).toContain(warning);
    } else {
      const { code, node } = vector.expect;
      expect(result.ok).toBe(false);
      const errors = result.ok ? [] : result.errors;
      expect(errors.map((e) => e.code)).toContain(code);
      if (node !== undefined) expect(errors.find((e) => e.code === code)?.nodeId).toBe(node);
    }
  });
});
