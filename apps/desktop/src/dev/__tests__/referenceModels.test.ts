// The glass-box reference models in /docs/reference-models/ must load onto the
// canvas and compile back to the exact same IR (so they import cleanly).

import { describe, expect, it } from 'vitest';
import type { IrModel } from '@ultimate-tricki/types';
import { compileGraphToIr, unknownKindIssues } from '@/utils/aiBuilderCompile';
import { irToBuilderGraph } from '@/utils/aiBuilderGraph';

const files = import.meta.glob<IrModel>('../../../../../docs/reference-models/*.json', { eager: true, import: 'default' });
const models = Object.entries(files).map(([path, ir]) => [path.split('/').pop() ?? path, ir] as const);

describe('reference models', () => {
  it('ships six models', () => {
    expect(models).toHaveLength(6);
  });

  it.each(models)('%s round-trips through the builder with no issues', (_file, ir) => {
    expect(unknownKindIssues(ir.nodes)).toEqual([]);
    const result = compileGraphToIr(irToBuilderGraph(ir), { name: ir.name, signedBy: null });
    if (!result.ok) throw new Error(JSON.stringify(result.errors));
    expect(result.warnings).toEqual([]);
    expect(result.ir).toEqual(ir);
  });
});
