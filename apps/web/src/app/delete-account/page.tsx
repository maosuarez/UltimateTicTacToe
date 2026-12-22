'use client';

// Public address given to Google Play: explains the deletion to anyone and
// carries it out for a signed-in player.

import { useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { DeleteAccountDialog } from '@/components/legal/DeleteAccountDialog';
import { LegalPage } from '@/components/legal/LegalPage';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useUserStore } from '@/stores/userStore';

export default function DeleteAccountPage(): React.ReactElement {
  const { t } = useTranslation();
  const { authChecked, session, isGuest } = useAuthSession();
  const deleteAccount = useUserStore((s) => s.deleteAccount);
  const [asking, setAsking] = useState(false);
  const [deleted, setDeleted] = useState(false);

  const confirm = async (): Promise<void> => {
    await deleteAccount();
    setAsking(false);
    setDeleted(true);
  };

  if (deleted) {
    return <LegalPage title={t('deleteAccount.doneTitle')}><p role="status">{t('deleteAccount.doneBody')}</p></LegalPage>;
  }

  return (
    <LegalPage title={t('pageTitle.deleteAccount')}>
      <p>{t('deleteAccount.intro')}</p>
      <h2 className="t-h3">{t('deleteAccount.removedTitle')}</h2>
      <p>{t('deleteAccount.removedBody')}</p>
      <h2 className="t-h3">{t('deleteAccount.keptTitle')}</h2>
      <p>{t('deleteAccount.keptBody')}</p>
      {authChecked && session && !isGuest ? (
        <>
          <p>{t('deleteAccount.signedInAs', { email: session.email })}</p>
          <button className="btn danger" onClick={() => setAsking(true)}>{t('pageTitle.deleteAccount')}</button>
        </>
      ) : authChecked && (
        <>
          <p>{t('deleteAccount.howTo')}</p>
          <Link href="/" className="btn primary">{t('pageTitle.signIn')}</Link>
        </>
      )}
      {asking && <DeleteAccountDialog onCancel={() => setAsking(false)} onConfirm={confirm} />}
    </LegalPage>
  );
}
