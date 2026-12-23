import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { colors } from '@ultimate-tricki/ui';
import { AVATAR_PRESETS, PLAYER_AVATAR_IDS, type PlayerAvatarId } from '@ultimate-tricki/ui/avatars';

const SIZE = 60;

interface Props {
  /** The figure in use, or null for a picture that is not one of them. */
  value: string | null;
  disabled: boolean;
  onChange: (id: PlayerAvatarId) => void;
}

/** The figures an account can choose from. */
export const AvatarGrid: FC<Props> = ({ value, disabled, onChange }) => {
  const { t } = useTranslation();
  return (
    <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel={t('avatars.title')}>
      {PLAYER_AVATAR_IDS.map((id) => (
        <Pressable
          key={id}
          style={[styles.option, value === id && styles.current]}
          disabled={disabled}
          onPress={() => onChange(id)}
          accessibilityRole="radio"
          accessibilityLabel={t(`avatars.names.${id}`)}
          accessibilityState={{ checked: value === id, disabled }}
        >
          <View style={styles.figure}><SvgXml xml={AVATAR_PRESETS[id]} width={SIZE} height={SIZE} /></View>
        </Pressable>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, paddingBottom: 4 },
  option: { padding: 3, minWidth: SIZE + 10, minHeight: SIZE + 10, borderRadius: 21, borderWidth: 2, borderColor: 'transparent' },
  current: { borderColor: colors.blueHi },
  figure: { width: SIZE, height: SIZE, borderRadius: SIZE * 0.29, overflow: 'hidden' },
});
