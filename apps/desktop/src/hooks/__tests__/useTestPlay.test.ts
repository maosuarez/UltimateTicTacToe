import { describe, expect, it } from 'vitest';
import { compileForTestPlay } from '@/hooks/useTestPlay';
import { serializeIr } from '@/utils/aiModelHash';
import { composedGraph, graph, node, outputNode } from '@/utils/__tests__/aiBuilderFixtures';

describe('compileForTestPlay', () => {
  it('compiles an unsigned IR of the current canvas', () => {
    const result = compileForTestPlay(composedGraph(), 'Mine');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.ir.signed_by).toBeNull();
      expect(JSON.parse(serializeIr(result.ir)).name).toBe('Mine');
    }
  });

  it('falls back to "Untitled model" when the name is empty', () => {
    const result = compileForTestPlay(composedGraph(), '   ');
    expect(result.ok && result.ir.name).toBe('Untitled model');
  });

  it('is unavailable (with a reason) while the graph does not compile', () => {
    const result = compileForTestPlay(graph([node('r', 'random_move')], []), 'Mine');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0].message).toMatch(/Model Output/);
  });

  it('is unavailable for an empty canvas', () => {
    const result = compileForTestPlay({ nodes: [outputNode()], edges: [] }, 'Mine');
    expect(result.ok).toBe(false);
  });
});
