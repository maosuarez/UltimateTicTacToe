import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { FormScreen } from '../ui/FormScreen';
import { ScreenHeader } from '../ui/ScreenHeader';

/** Shown while a quick match looks for a room. */
export const QuickSearch: FC<{ onCancel: () => void }> = ({ onCancel }) => {
  const { t } = useTranslation();
  return (
    <FormScreen
      header={<ScreenHeader title={t('online.title')} onBack={onCancel} backLabel={t('local.backHome')} />}
      footer={<Button kind="secondary" label={t('common.cancel')} onPress={onCancel} />}
    >
      <EmptyState title={t('online.searching')} loading />
    </FormScreen>
  );
};
