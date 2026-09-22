import { useState } from 'react';
import type { FC } from 'react';
import { useBuilderValidation } from '@/hooks/useBuilderValidation';
import { Icon } from '@/components/ui';

const COPY_RESET_MS = 1500;

/**
 * Debug panel (task 3.3): the current compiled AST as formatted JSON, live —
 * it reads the same `useBuilderValidation` the canvas and validation panel
 * use, so connecting/disconnecting blocks updates it immediately.
 */
export const AstDebugPanel: FC = () => {
  const { result } = useBuilderValidation();
  const [copied, setCopied] = useState(false);

  const json = result.ok ? JSON.stringify(result.ir, null, 2) : null;

  const copy = async (): Promise<void> => {
    if (!json) return;
    try {
      await navigator.clipboard.writeText(json);
      setCopied(true);
      setTimeout(() => setCopied(false), COPY_RESET_MS);
    } catch {
      // Clipboard unavailable (permissions / insecure context): nothing to recover from here.
    }
  };

  return (
    <section className="lab-ast" aria-label="AI plan debug panel">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="t-h3">AI Plan (AST)</span>
        <button className="btn ghost sm" disabled={!json} onClick={() => void copy()}>
          <Icon name={copied ? 'check' : 'copy'} size={12} /> {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      {json ? (
        <pre className="lab-ast-json t-mono">{json}</pre>
      ) : (
        <div className="t-cap dim lab-ast-empty">Fix the issues on the canvas to see your AI's plan.</div>
      )}
    </section>
  );
};
