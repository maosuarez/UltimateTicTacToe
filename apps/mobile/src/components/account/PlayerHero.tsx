import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { Avatar } from '../ui/Avatar';
import { Reveal } from '../ui/Reveal';
import { Skeleton } from '../ui/Skeleton';

interface Props {
  name: string;
  meta: string;
  rating?: number;
  /** The name is not known yet: its place is kept so nothing jumps when it arrives. */
  loading?: boolean;
}

/** Who is playing: the same card on Profile and Account. */
export const PlayerHero: FC<Props> = ({ name, meta, rating, loading = false }) => {
  const { t } = useTranslation();
  return (
    <View style={styles.hero} accessibilityState={{ busy: loading }}>
      {loading ? <Skeleton width={72} height={72} radius={36} /> : <Reveal kind="pop"><Avatar name={name} size={72} /></Reveal>}
      <View style={styles.nameLine}>
        {loading ? <Skeleton width={140} height={20} /> : <Text style={styles.name} numberOfLines={1}>{name}</Text>}
      </View>
      <Text style={styles.meta} numberOfLines={1}>{meta}</Text>
      {loading ? <Skeleton width={80} height={17} /> : rating !== undefined ? <Text style={styles.rating}>{t('profile.rating', { rating })}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: 6, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg, padding: 20 },
  nameLine: { minHeight: 30, marginTop: 6, justifyContent: 'center', maxWidth: '100%' },
  name: { color: colors.text, fontSize: 22, fontWeight: '700' },
  meta: { color: colors.text2, fontSize: 13 },
  rating: { color: colors.blueHi, fontWeight: '700' },
});
