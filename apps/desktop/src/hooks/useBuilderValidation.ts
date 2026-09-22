// useBuilderValidation.ts — compiles the canvas held in aiBuilderStore and
// exposes the result: issues for the validation panel, `canSave`, the
// (unsigned) IR when valid, and the ids of blocks to highlight.

import { useMemo } from 'react';
import type { IrModel } from '@ultimate-tricki/types';
import type { BuilderIssue, CompileResult } from '@/types/aiBuilder.types';
import { useAiBuilderStore } from '@/stores/aiBuilderStore';
import { compileGraphToIr } from '@/utils/aiBuilderCompile';

export interface BuilderValidation {
  result: CompileResult;
  /** Errors first, then warnings. */
  issues: BuilderIssue[];
  /** True only when the model compiles without errors. */
  canSave: boolean;
  /** Unsigned IR of the current canvas; null while there are errors. Save (signing) adds `signed_by`. */
  ir: IrModel | null;
  /** Blocks with an error, for highlighting on the canvas. */
  invalidNodeIds: ReadonlySet<string>;
}

export function useBuilderValidation(): BuilderValidation {
  const nodes = useAiBuilderStore((s) => s.nodes);
  const edges = useAiBuilderStore((s) => s.edges);
  const modelName = useAiBuilderStore((s) => s.modelName);

  return useMemo(() => {
    const result = compileGraphToIr({ nodes, edges }, { name: modelName, signedBy: null });
    const issues = result.ok ? result.warnings : result.errors;
    const invalidNodeIds = new Set(
      result.ok ? [] : result.errors.flatMap((e) => (e.nodeId === undefined ? [] : [e.nodeId])),
    );
    return { result, issues, canSave: result.ok, ir: result.ok ? result.ir : null, invalidNodeIds };
  }, [nodes, edges, modelName]);
}
