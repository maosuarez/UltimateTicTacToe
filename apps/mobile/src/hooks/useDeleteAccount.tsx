import { useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { useUserStore } from '../stores/userStore';
import { leaveLiveMatch } from './useSignOutConfirm';

// A failed deletion keeps the dialog open with the reason and the session untouched.
export function useDeleteAccount(): { ask: () => void; dialog: ReactElement } {
  const { t } = useTranslation();
  const deleteAccount = useUserStore((s) => s.deleteAccount);
  const [open, setOpen] = useState(false);

  const confirm = async (): Promise<void> => {
    await deleteAccount();
    leaveLiveMatch();
    setOpen(false);
  };

  return {
    ask: () => setOpen(true),
    dialog: (
      <ConfirmDialog
        visible={open}
        title={t('deleteAccount.title')}
        message={t('deleteAccount.body')}
        confirmLabel={t('deleteAccount.confirm')}
        onConfirm={confirm}
        onCancel={() => setOpen(false)}
      />
    ),
  };
}
