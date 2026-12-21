import { useTranslation } from 'react-i18next';
import type { OnlineIdentity } from '@/hooks/useOnlineIdentity';

/** Explains why online actions are unavailable while the username is unknown. */
export function ProfileNameNotice({ identity }: { identity: OnlineIdentity }): React.ReactElement | null {
  const { t } = useTranslation();
  if (identity.ready) return null;
  return (
    <div className="row t-cap" role="status" style={{ gap: 8, marginTop: 10 }}>
      <span>{identity.failed ? t('create.profileFailed') : t('create.profileLoading')}</span>
      {identity.failed && <button type="button" className="btn ghost sm" onClick={identity.retry}>{t('common.retry')}</button>}
    </div>
  );
}
