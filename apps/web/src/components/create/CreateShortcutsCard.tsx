'use client';

// CreateShortcutsCard.tsx — Ported from apps/desktop/src/components/create/.
// Keyboard shortcut hints for the Create Game view.
// Each row is also a button, so mouse/touch users can trigger the same action.

import React from 'react';
import { useTranslation } from 'react-i18next';
import { Kbd } from '@/components/ui';
import { isMacPlatform } from '@/utils/platform';

interface CreateShortcutsCardProps {
  onCreate: () => void;
  onCancel: () => void;
  createDisabled: boolean;
}

const ROW_STYLE: React.CSSProperties = { width: '100%', justifyContent: 'flex-start', gap: 4, fontSize: 12, padding: '4px 6px' };

export function CreateShortcutsCard({ onCreate, onCancel, createDisabled }: CreateShortcutsCardProps): React.ReactElement {
  const { t } = useTranslation();
  // Resolved after mount so server and first client render agree (web SSR).
  const [isMac, setIsMac] = React.useState(false);
  React.useEffect(() => setIsMac(isMacPlatform()), []);

  return (
    <div className="card wide-only" style={{ padding: 14, marginTop: 12 }}>
      <div className="t-tag" style={{ marginBottom: 6 }}>{t('create.shortcuts.title')}</div>
      <button type="button" className="btn ghost" style={{ ...ROW_STYLE, marginBottom: 4 }} onClick={onCreate} disabled={createDisabled}>
        <span className="muted">{t('create.shortcuts.create')}</span><div className="spacer" />
        <Kbd>{isMac ? '⌘' : 'Ctrl'}</Kbd><Kbd>Enter</Kbd>
      </button>
      <button type="button" className="btn ghost" style={ROW_STYLE} onClick={onCancel}>
        <span className="muted">{t('common.cancel')}</span><div className="spacer" /><Kbd>Esc</Kbd>
      </button>
    </div>
  );
}
