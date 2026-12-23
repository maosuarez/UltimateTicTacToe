import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { BOTS, type BotLevel } from '../../services/ai/bots';
import { LEVEL_COLOR } from '../../theme/botColors';
import { Icon } from '../ui/Icon';
import { OptionCards } from './OptionCards';

interface Props {
  value: BotLevel;
  onChange: (level: BotLevel) => void;
  rows: boolean;
}

/** The three rivals. */
export const BotPicker: FC<Props> = ({ value, onChange, rows }) => {
  const { t } = useTranslation();
  return (
    <OptionCards
      label={t('home.rival')}
      value={value}
      onChange={onChange}
      rows={rows}
      options={BOTS.map(({ level, name }) => ({
        value: level,
        lead: <Icon name="cpu" size={rows ? 30 : 26} color={LEVEL_COLOR[level]} />,
        title: name,
        body: t(`ai.${level}`),
        tag: { text: t(`bot.${level}`), color: LEVEL_COLOR[level] },
      }))}
    />
  );
};
