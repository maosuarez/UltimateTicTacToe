import { describe, expect, it } from 'vitest';
import type { IrModel } from '@ultimate-tricki/types';
import { compileGraphToIr } from '@/utils/aiBuilderCompile';
import { irToBuilderGraph } from '@/utils/aiBuilderGraph';
import { IMPORT_MAX_BYTES, parseImportedModel } from '@/utils/importedModel';

const files = import.meta.glob<IrModel>('../../../../../docs/reference-models/*.json', { eager: true, import: 'default' });
const referenceModels = Object.entries(files).map(([path, ir]) => [path.split('/').pop() ?? path, ir] as const);
const [, squeezer] = referenceModels.find(([f]) => f === 'squeezer.json') ?? referenceModels[0];

const message = (text: string): string => {
  const r = parseImportedModel(text);
  if (r.ok) throw new Error('expected a rejection');
  return r.message;
};

describe('parseImportedModel', () => {
  it.each(referenceModels)('accepts %s and recompiles it to the same IR', (_f, ir) => {
    const result = parseImportedModel(JSON.stringify(ir));
    if (!result.ok) throw new Error(result.message);
    const compiled = compileGraphToIr(irToBuilderGraph(result.ir), { name: result.ir.name, signedBy: null });
    expect(compiled.ok && compiled.ir).toEqual(ir);
  });

  it('ignores signed_by from the file', () => {
    const signed = { ...squeezer, signed_by: { user_id: 'someone-else', display_name: 'X' } };
    expect(parseImportedModel(JSON.stringify(signed)).ok).toBe(true);
  });

  it('rejects a removed minimax node, naming the node', () => {
    const ir = { ...squeezer, nodes: [...squeezer.nodes, { id: 'mm_1', type: 'minimax', depth: 3 }] };
    const msg = message(JSON.stringify(ir));
    expect(msg).toContain('mm_1');
    expect(parseImportedModel(JSON.stringify(ir))).toMatchObject({ ok: false, code: 'unknown_block' });
    expect(msg).toMatch(/removed/);
  });

  it('rejects malformed JSON', () => {
    expect(message('{ "version": 3,')).toBe('This is not valid JSON.');
  });

  it('rejects empty input', () => {
    expect(message('   ')).toMatch(/Paste a model/);
  });

  it('rejects text over 64 KiB before parsing', () => {
    expect(message(' '.repeat(IMPORT_MAX_BYTES + 1))).toMatch(/64 KiB/);
  });

  it('rejects JSON that is not a model or an unsupported version', () => {
    expect(message('[1,2]')).toMatch(/not an AI Builder model/);
    expect(message(JSON.stringify({ ...squeezer, version: 999 }))).toMatch(/supported version/);
  });

  it('rejects an uncompilable graph with the first compile error', () => {
    const ir = { ...squeezer, edges: [] };
    const msg = message(JSON.stringify(ir));
    expect(msg.length).toBeGreaterThan(0);
    expect(parseImportedModel(JSON.stringify(ir))).toMatchObject({ ok: false, code: 'compile' });
  });
});
