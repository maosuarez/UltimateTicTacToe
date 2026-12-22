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
      {loading ? <Skeleton width={56} height={56} radius={28} /> : <Reveal kind="pop"><Avatar name={name} size={56} /></Reveal>}
      <View style={styles.who}>
        {loading ? <Skeleton width={140} height={20} /> : <Text style={styles.name} numberOfLines={1}>{name}</Text>}
        <Text style={styles.meta} numberOfLines={1}>{meta}</Text>
        {loading ? <Skeleton width={80} height={17} /> : rating !== undefined ? <Text style={styles.rating}>{t('profile.rating', { rating })}</Text> : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 104, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg, padding: 16 },
  who: { flex: 1, gap: 4 },
  name: { color: colors.text, fontSize: 20, fontWeight: '700' },
  meta: { color: colors.text2, fontSize: 14 },
  rating: { color: colors.blueHi, fontSize: 14, fontWeight: '700' },
});
