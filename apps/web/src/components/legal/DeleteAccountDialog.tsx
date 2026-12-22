'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog } from '@/components/ui';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';

interface DeleteAccountDialogProps {
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export function DeleteAccountDialog({ onCancel, onConfirm }: DeleteAccountDialogProps): React.ReactElement {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorKey | null>(null);
  const cancel = (): void => { if (!busy) onCancel(); };

  const confirm = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
    } catch (err) {
      console.warn('[account] deletion failed:', err);
      setError(errorKeyOf(err));
      setBusy(false);
    }
  };

  return (
    <Dialog label={t('deleteAccount.confirmTitle')} onClose={cancel} width="360px">
      <div style={{ fontWeight: 700 }}>{t('deleteAccount.confirmTitle')}</div>
      <div className="t-cap">{t('deleteAccount.confirmBody')}</div>
      {error && <div role="alert" style={{ color: 'var(--danger-text)', fontSize: 12 }}>{t(error)}</div>}
      <div className="row" style={{ gap: 10 }}>
        <button className="btn ghost" style={{ flex: 1 }} disabled={busy} onClick={cancel}>{t('common.cancel')}</button>
        <button className="btn danger" style={{ flex: 1 }} disabled={busy} onClick={() => void confirm()}>
          {busy ? t('common.loading') : t('deleteAccount.confirm')}
        </button>
      </div>
    </Dialog>
  );
}
