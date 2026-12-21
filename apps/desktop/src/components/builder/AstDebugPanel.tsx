import { useState } from 'react';
import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { useBuilderValidation } from '@/hooks/useBuilderValidation';
import { Icon } from '@/components/ui';

const COPY_RESET_MS = 1500;

/**
 * Debug panel (task 3.3): the current compiled AST as formatted JSON, live —
 * it reads the same `useBuilderValidation` the canvas and validation panel
 * use, so connecting/disconnecting blocks updates it immediately.
 */
export const AstDebugPanel: FC = () => {
  const { t } = useTranslation();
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
    <section className="lab-ast" aria-label={t('builder.lab.ast.label')}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="t-h3">{t('builder.lab.ast.title')}</span>
        <button className="btn ghost sm" disabled={!json} onClick={() => void copy()}>
          <Icon name={copied ? 'check' : 'copy'} size={12} /> {copied ? t('builder.lab.ast.copied') : t('builder.lab.ast.copy')}
        </button>
      </div>
      {json ? (
        <pre className="lab-ast-json t-mono">{json}</pre>
      ) : (
        <div className="t-cap dim lab-ast-empty">{t('builder.lab.ast.empty')}</div>
      )}
    </section>
  );
};
