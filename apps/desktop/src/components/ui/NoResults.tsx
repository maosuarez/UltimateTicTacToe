import React from 'react';
import { useTranslation } from 'react-i18next';

/** A search or filter matched nothing: distinct from "nothing here yet". */
export function NoResults({ onClear }: { onClear: () => void }): React.ReactElement {
  const { t } = useTranslation();
  return (
    <div className="no-results" data-testid="no-results" style={{ textAlign: 'center', padding: '32px 16px' }}>
      <p style={{ margin: 0, fontWeight: 600, fontSize: 14, color: 'var(--text-2)' }}>{t('empty.filtered.title')}</p>
      <p className="t-cap" style={{ margin: '6px 0 14px' }}>{t('empty.filtered.body')}</p>
      <button type="button" className="btn sm" onClick={onClear}>{t('empty.filtered.clear')}</button>
    </div>
  );
}
