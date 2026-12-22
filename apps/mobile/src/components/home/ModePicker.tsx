import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { PlayMode } from '../../stores/homeStore';
import type { IconName } from '../ui/Icon';
import { Segmented } from '../ui/Segmented';

const MODES: ReadonlyArray<{ mode: PlayMode; icon: IconName }> = [
  { mode: 'ai', icon: 'cpu' },
  { mode: 'online', icon: 'globe' },
  { mode: 'local', icon: 'users' },
];

interface Props {
  value: PlayMode;
  onChange: (mode: PlayMode) => void;
}

/** The ways to play, side by side. */
export const ModePicker: FC<Props> = ({ value, onChange }) => {
  const { t } = useTranslation();
  return <Segmented label={t('home.subtitle')} value={value} onChange={onChange} options={MODES.map(({ mode, icon }) => ({ value: mode, icon, label: t(`home.${mode}.title`) }))} />;
};
