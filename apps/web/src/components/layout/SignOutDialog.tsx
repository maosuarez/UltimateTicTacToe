'use client';

import { useTranslation } from 'react-i18next';
import { Dialog } from '@/components/ui';

interface SignOutDialogProps {
  onCancel: () => void;
  onConfirm: () => void;
}

export function SignOutDialog({ onCancel, onConfirm }: SignOutDialogProps): React.ReactElement {
  const { t } = useTranslation();
  return (
    <Dialog label={t('nav.signOutConfirmTitle')} onClose={onCancel} width="320px" style={{ padding: 24, gap: 0 }}>
      <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 8 }}>{t('nav.signOutConfirmTitle')}</div>
      <div className="t-cap" style={{ marginBottom: 18 }}>
        {t('nav.signOutConfirmBody')}
      </div>
      <div className="row" style={{ gap: 10 }}>
        <button className="btn ghost" style={{ flex: 1 }} onClick={onCancel}>{t('common.cancel')}</button>
        <button className="btn danger" style={{ flex: 1 }} onClick={onConfirm}>{t('nav.signOut')}</button>
      </div>
    </Dialog>
  );
}
