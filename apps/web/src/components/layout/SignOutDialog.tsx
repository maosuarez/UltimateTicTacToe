'use client';

import { useTranslation } from 'react-i18next';

interface SignOutDialogProps {
  onCancel: () => void;
  onConfirm: () => void;
}

export function SignOutDialog({ onCancel, onConfirm }: SignOutDialogProps): React.ReactElement {
  const { t } = useTranslation();
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--overlay)',
        backdropFilter: 'blur(4px)',
      }}
      onClick={onCancel}
    >
      <div
        style={{
          width: 'min(320px, calc(100vw - 32px))',
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 16,
          padding: 24,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 8 }}>{t('nav.signOutConfirmTitle')}</div>
        <div className="t-cap" style={{ marginBottom: 18 }}>
          {t('nav.signOutConfirmBody')}
        </div>
        <div className="row" style={{ gap: 10 }}>
          <button className="btn ghost" style={{ flex: 1 }} onClick={onCancel}>{t('common.cancel')}</button>
          <button className="btn danger" style={{ flex: 1 }} onClick={onConfirm}>{t('nav.signOut')}</button>
        </div>
      </div>
    </div>
  );
}
