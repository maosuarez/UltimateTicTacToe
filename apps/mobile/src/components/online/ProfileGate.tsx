import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '../ui/EmptyState';
import { FormScreen } from '../ui/FormScreen';
import { LoadFailed } from '../ui/LoadFailed';
import { ScreenHeader } from '../ui/ScreenHeader';

interface Props {
  /** What is missing is the guest's session, not a username. */
  guest?: boolean;
  failed: boolean;
  onRetry: () => void;
  onBack: () => void;
}

/** Shown instead of the online menu until the username is known, or the guest has a session: creating or joining needs it. */
export const ProfileGate: FC<Props> = ({ guest = false, failed, onRetry, onBack }) => {
  const { t } = useTranslation();
  return (
    <FormScreen header={<ScreenHeader title={t('online.title')} onBack={onBack} backLabel={t('local.backHome')} />}>
      {failed ? <LoadFailed message={t(guest ? 'online.guestFailed' : 'online.profileFailed')} onRetry={onRetry} /> : <EmptyState title={t(guest ? 'lobby.status.connecting' : 'online.profileLoading')} loading />}
    </FormScreen>
  );
};
