// useAdminImportModel.ts — Admin → Import models: validates pasted or picked
// JSON with parseImportedModel and loads it onto the AI Builder canvas. When
// the canvas already has blocks, the first Import only asks for confirmation
// (click again). Never registers the model: that happens in the builder's save flow.

import { useCallback, useState } from 'react';
import { useAiBuilderStore } from '@/stores/aiBuilderStore';
import type { BuilderIssue } from '@/types/aiBuilder.types';
import { IMPORT_MAX_BYTES, parseImportedModel, type ImportErrorCode } from '@/utils/importedModel';

export interface ImportError {
  code: ImportErrorCode;
  message: string;
  /** The builder issue behind the error, for the screen to translate. */
  issue?: BuilderIssue;
}

export interface UseAdminImportModelResult {
  text: string;
  setText: (text: string) => void;
  error: ImportError | null;
  confirming: boolean;
  submit: () => void;
  readFile: (file: File) => Promise<void>;
}

export function useAdminImportModel(onImported: () => void): UseAdminImportModelResult {
  const canvasHasBlocks = useAiBuilderStore((s) => s.nodes.some((n) => n.kind !== 'model_output'));
  const loadFromIr = useAiBuilderStore((s) => s.loadFromIr);
  const [text, setTextState] = useState('');
  const [error, setError] = useState<ImportError | null>(null);
  const [confirming, setConfirming] = useState(false);

  const setText = useCallback((value: string) => {
    setTextState(value);
    setError(null);
    setConfirming(false);
  }, []);

  const submit = useCallback(() => {
    const result = parseImportedModel(text);
    if (!result.ok) {
      setError({ code: result.code, message: result.message, ...(result.issue === undefined ? {} : { issue: result.issue }) });
      setConfirming(false);
      return;
    }
    if (canvasHasBlocks && !confirming) {
      setConfirming(true);
      return;
    }
    loadFromIr(result.ir);
    setConfirming(false);
    onImported();
  }, [text, canvasHasBlocks, confirming, loadFromIr, onImported]);

  const readFile = useCallback(async (file: File) => {
    if (file.size > IMPORT_MAX_BYTES) {
      setTextState('');
      setConfirming(false);
      setError({ code: 'too_large', message: `The model is larger than ${IMPORT_MAX_BYTES / 1024} KiB.` });
      return;
    }
    setText(await file.text());
  }, [setText]);

  return { text, setText, error, confirming, submit, readFile };
}
