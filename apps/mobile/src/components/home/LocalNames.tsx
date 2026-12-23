import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { Player } from '@ultimate-tricki/types';
import { Mark } from '../game/Mark';
import { Field } from '../ui/Field';
import { StartsNotice } from './StartsNotice';

interface Props {
  names: Record<Player, string>;
  onChange: (player: Player, name: string) => void;
  /** One field above the other, with who starts, where the screen is tall enough. */
  rows: boolean;
}

/** Long enough for a name and short enough for the Play button. */
const MAX_NAME = 20;

/** The names of the two players who share this phone. */
export const LocalNames: FC<Props> = ({ names, onChange, rows }) => {
  const { t } = useTranslation();
  const field = (player: Player) => (
    <View style={!rows && styles.half}>
      <Field
        label={t(`local.name${player}`)}
        mark={<Mark player={player} size={14} />}
        placeholder={t(`players.default${player}`)}
        value={names[player]}
        onChangeText={(name) => onChange(player, name)}
        maxLength={MAX_NAME}
        autoCorrect={false}
        selectTextOnFocus
      />
    </View>
  );
  return (
    <View style={[styles.names, !rows && styles.side]}>
      {field('X')}
      {field('O')}
      {rows ? <StartsNotice name={names.X.trim() || t('players.defaultX')} /> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  names: { flexGrow: 1, gap: 14 },
  side: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  half: { flex: 1 },
});
