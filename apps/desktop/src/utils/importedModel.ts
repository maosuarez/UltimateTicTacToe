// importedModel.ts — validates an AI Builder model pasted or picked as JSON in
// the Admin console before it replaces the canvas (openspec admin-console-mvp,
// design.md D6). Pure. Applies the same rules the builder does: supported IR
// version and shape (parseSavedIr), current-catalog node kinds
// (unknownKindIssues, which names removed black-box blocks), and a clean
// compile of the resulting canvas graph (compileGraphToIr). `signed_by` is
// ignored: the normal save flow signs with the current user.

import type { IrModel } from '@ultimate-tricki/types';
import type { BuilderIssue } from '@/types/aiBuilder.types';
import { compileGraphToIr, unknownKindIssues } from '@/utils/aiBuilderCompile';
import { irToBuilderGraph } from '@/utils/aiBuilderGraph';
import { parseSavedIr } from '@/utils/savedModelIr';

/** Largest accepted model, in UTF-8 bytes (same cap as register_ai_model). */
export const IMPORT_MAX_BYTES = 64 * 1024;

/** Why an import was rejected; the UI localizes by code and shows `message` as the detail. */
export type ImportErrorCode = 'too_large' | 'empty' | 'invalid_json' | 'not_model' | 'unknown_block' | 'compile';

export type ImportedModelResult =
  | { ok: true; ir: IrModel }
  /** `issue` is the builder issue behind an `unknown_block` or `compile` error, for the screen to translate. */
  | { ok: false; code: ImportErrorCode; message: string; issue?: BuilderIssue };

const fail = (code: ImportErrorCode, message: string, issue?: BuilderIssue): ImportedModelResult => ({ ok: false, code, message, ...(issue === undefined ? {} : { issue }) });

/** Parses and validates `text`, returning the model or the first error in plain language. */
export function parseImportedModel(text: string): ImportedModelResult {
  if (new TextEncoder().encode(text).length > IMPORT_MAX_BYTES) {
    return fail('too_large', `The model is larger than ${IMPORT_MAX_BYTES / 1024} KiB.`);
  }
  if (text.trim().length === 0) return fail('empty', 'Paste a model or choose a .json file.');

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return fail('invalid_json', 'This is not valid JSON.');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return fail('not_model', 'This JSON is not an AI Builder model.');
  }

  const nodes = (raw as Record<string, unknown>).nodes;
  if (Array.isArray(nodes)) {
    const [unknownKind] = unknownKindIssues(nodes);
    if (unknownKind) {
      return fail('unknown_block', unknownKind.nodeId ? `Block "${unknownKind.nodeId}": ${unknownKind.message}` : unknownKind.message, unknownKind);
    }
  }

  const ir = parseSavedIr(text);
  if (ir === null) return fail('not_model', 'This JSON is not an AI Builder model in a supported version.');

  const compiled = compileGraphToIr(irToBuilderGraph(ir), { name: ir.name, signedBy: null });
  if (!compiled.ok) return fail('compile', compiled.errors[0]?.message ?? 'The model does not compile.', compiled.errors[0]);
  return { ok: true, ir };
}
