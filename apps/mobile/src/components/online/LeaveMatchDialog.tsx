import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '../ui/ConfirmDialog';

interface Props {
  visible: boolean;
  // True when the server tracks the match: leaving then ends it as a loss via abandonment.
  authoritative: boolean;
  onLeave: () => void;
  onStay: () => void;
}

export const LeaveMatchDialog: FC<Props> = ({ visible, authoritative, onLeave, onStay }) => {
  const { t } = useTranslation();
  return (
  <ConfirmDialog
    visible={visible}
    title={t('online.leaveTitle')}
    message={authoritative ? t('online.leaveAuthoritative') : t('online.leaveOther')}
    confirmLabel={t('online.leaveConfirm')}
    cancelLabel={t('common.keepPlaying')}
    onConfirm={onLeave}
    onCancel={onStay}
  />
  );
};
