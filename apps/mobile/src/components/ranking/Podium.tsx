import type { FC } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { colors } from '@ultimate-tricki/ui';
import type { RankingEntry } from '../../types/api.types';
import { Avatar } from '../ui/Avatar';

/** From left to right: the second, the first and the third. */
const PLACES = [
  { rank: 2, metal: '#C9CED8', step: 74, avatar: 64 },
  { rank: 1, metal: '#FFC53D', step: 108, avatar: 82 },
  { rank: 3, metal: '#D98A4E', step: 52, avatar: 64 },
] as const;

interface Props {
  /** The first ones, best first; fewer than three leave their place empty. */
  top: RankingEntry[];
  myId?: string;
}

export const Podium: FC<Props> = ({ top, myId }) => {
  const narrow = useWindowDimensions().width < 360;
  return (
    <View style={styles.row}>
      {PLACES.map(({ rank, metal, step, avatar }) => {
        const entry = top.find((e) => e.rank === rank);
        if (!entry) return <View key={rank} style={styles.place} />;
        const { profile } = entry;
        const name = profile.displayName || profile.username;
        const size = narrow ? avatar - 10 : avatar;
        return (
          <View key={rank} style={styles.place} accessible accessibilityLabel={`${rank}. ${name}, ${profile.rating}`}>
            {rank === 1 ? <Svg width={34} height={26} viewBox="0 0 34 26" style={styles.crown}><Path d="M3 22V7l8 6 6-11 6 11 8-6v15z" fill={metal} /></Svg> : null}
            <View style={[styles.frame, { borderColor: metal, borderRadius: size * 0.29 + 5 }]}><Avatar name={name} userId={profile.id} avatarUrl={profile.avatarUrl} size={size} /></View>
            <Text style={[styles.name, profile.id === myId && { color: colors.blueHi }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1.2}>{name}</Text>
            <Text style={styles.rating} maxFontSizeMultiplier={1.2}>{profile.rating}</Text>
            <View style={[styles.step, { height: step, borderTopColor: metal }]}>
              <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
                <Defs><LinearGradient id={`step-${rank}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={colors.borderHi} /><Stop offset="1" stopColor={colors.surface} /></LinearGradient></Defs>
                <Rect width="100%" height="100%" fill={`url(#step-${rank})`} />
              </Svg>
              <Text style={[styles.number, { color: metal }]} maxFontSizeMultiplier={1}>{rank}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingBottom: 4 },
  place: { flex: 1, alignItems: 'center' },
  crown: { marginBottom: 4 },
  frame: { borderWidth: 3, padding: 2 },
  name: { color: colors.text, fontSize: 15, fontWeight: '700', marginTop: 8, maxWidth: '100%' },
  rating: { color: colors.text2, fontSize: 14, marginBottom: 8, fontVariant: ['tabular-nums'] },
  step: { width: '100%', alignItems: 'center', borderTopWidth: 4, borderTopLeftRadius: 12, borderTopRightRadius: 12, overflow: 'hidden', paddingTop: 5 },
  number: { fontSize: 30, fontWeight: '800' },
});
