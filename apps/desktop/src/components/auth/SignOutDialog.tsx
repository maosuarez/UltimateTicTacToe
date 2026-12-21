import React from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog, Icon } from '../ui';
import { useUserStore } from '@/stores/userStore';

/** One confirmation for every sign-out button; open state lives in the user store. */
export function SignOutDialog(): React.ReactElement | null {
  const { t } = useTranslation();
  const open = useUserStore((s) => s.signOutDialogOpen);
  const cancelSignOut = useUserStore((s) => s.cancelSignOut);
  const signOut = useUserStore((s) => s.signOut);

  if (!open) return null;

  return (
    <Dialog labelledBy="signout-title" describedBy="signout-body" onClose={cancelSignOut} focusSelf over="window" zIndex={200} width="340px" style={{ padding: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div aria-hidden="true" style={{ width: 44, height: 44, borderRadius: '50%', background: 'var(--danger-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--danger-text)', flexShrink: 0 }}>
          <Icon name="log-out" size={20} />
        </div>
        <div>
          <h2 id="signout-title" style={{ margin: 0, fontWeight: 700, fontSize: 15 }}>{t('nav.signOutConfirmTitle')}</h2>
          <div id="signout-body" className="t-cap" style={{ marginTop: 2 }}>{t('nav.signOutConfirmBody')}</div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button className="btn ghost" style={{ flex: 1 }} onClick={cancelSignOut}>{t('common.cancel')}</button>
        <button className="btn danger" style={{ flex: 1 }} onClick={() => void signOut()}>{t('nav.signOut')}</button>
      </div>
    </Dialog>
  );
}
