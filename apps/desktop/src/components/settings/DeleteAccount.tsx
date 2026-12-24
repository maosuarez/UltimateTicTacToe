import { useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { useUserStore } from '@/stores/userStore';
import { Dialog } from '@/components/ui';
import { useMatchBusy } from '@/hooks/useMatchBusy';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';
import { SettingsRow } from './SettingsGroup';

/** The way to erase the account. A failure keeps the question open with the reason, and the session untouched. */
export function DeleteAccount(): ReactElement {
  const { t } = useTranslation();
  const deleteAccount = useUserStore((s) => s.deleteAccount);
  // In a match the rival would be left waiting.
  const busy = useMatchBusy();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<ErrorKey | null>(null);
  const close = (): void => { if (!deleting) { setOpen(false); setError(null); } };

  const confirm = async (): Promise<void> => {
    setDeleting(true);
    setError(null);
    try {
      await deleteAccount();
    } catch (err) {
      console.error('[settings] account not deleted:', err);
      setError(errorKeyOf(err));
      setDeleting(false);
    }
  };

  return (
    <>
      <SettingsRow last label={t('settings.account.delete')} desc={t(busy ? 'settings.account.deleteBusy' : 'settings.account.deleteDesc')}
        control={<button type="button" className="btn danger sm" disabled={busy} onClick={() => setOpen(true)}>{t('settings.account.delete')}</button>} />
      {open && (
        <Dialog labelledBy="delete-account-title" describedBy="delete-account-body" onClose={close} focusSelf over="window" zIndex={200} width="380px" style={{ padding: 24 }}>
          <h2 id="delete-account-title" className="t-h2">{t('settings.account.deleteTitle')}</h2>
          <div id="delete-account-body" className="muted" style={{ fontSize: 13.5 }}>{t('settings.account.deleteBody')}</div>
          {error !== null && <div role="alert" style={{ color: 'var(--danger-text)', fontSize: 13 }}>{t(error)}</div>}
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn ghost" style={{ flex: 1 }} disabled={deleting} onClick={close}>{t('common.cancel')}</button>
            <button type="button" className="btn danger" style={{ flex: 1 }} disabled={deleting} onClick={() => void confirm()}>{t('settings.account.deleteConfirm')}</button>
          </div>
        </Dialog>
      )}
    </>
  );
}
