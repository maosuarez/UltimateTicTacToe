import { useEffect, useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { formatRatingChange, type RatingResult } from '@ultimate-tricki/game-core';
import { colors } from '@ultimate-tricki/ui';
import { appear, between, useEnter, type Motion } from '../../hooks/useEnter';

/** After the title and the score, however fast the server answers. */
const ENTER_AT_MS = 1750;
const COUNT_MS = 600;
const STEP_MS = 40;

/** Counts from one number to the other once `on`; without motion it is already there. */
function useCount(from: number, to: number, on: boolean, delay: number): number {
  const [shown, setShown] = useState(on ? from : to);
  useEffect(() => {
    if (!on) { setShown(to); return; }
    const start = Date.now() + delay;
    const timer = setInterval(() => {
      const part = Math.min(1, Math.max(0, (Date.now() - start) / COUNT_MS));
      setShown(Math.round(from + (to - from) * part));
      if (part === 1) clearInterval(timer);
    }, STEP_MS);
    return () => clearInterval(timer);
  }, [from, to, on, delay]);
  return shown;
}

const Pill: FC<{ change: number; newRating: number | null; motion: Motion; height: number; openedAt: number }> = ({ change, newRating, motion, height, openedAt }) => {
  const { t } = useTranslation();
  const [delay] = useState(() => Math.max(0, openedAt + ENTER_AT_MS - Date.now()));
  const value = useEnter(motion, delay, 450, Easing.out(Easing.back(1.8)));
  const rating = useCount((newRating ?? 0) - change, newRating ?? 0, motion !== false, delay + 50);
  const [color, back] = change > 0 ? [colors.green, 'rgba(34,197,94,.17)'] : change < 0 ? [colors.redHi, 'rgba(239,68,68,.15)'] : [colors.text, colors.card];
  return (
    <Animated.View testID="result-rating" style={[styles.pill, { height, borderRadius: height / 2, backgroundColor: back, opacity: appear(value), transform: [{ scale: between(value, 0.3, 1) }] }]}>
      <Text testID="result-rating-change" style={[styles.change, { color, fontSize: height / 2 }]} maxFontSizeMultiplier={1.2}>{formatRatingChange(change)}</Text>
      {newRating !== null && <Text testID="result-rating-new" style={styles.rating} accessibilityLabel={t('online.newRating', { rating: newRating })} maxFontSizeMultiplier={1.2}>{t('online.elo', { elo: rating })}</Text>}
    </Animated.View>
  );
};

/** What the server stored for my rating. Nothing is guessed: until it answers, it says so. */
export const ResultRating: FC<{ rating: RatingResult; motion: Motion; height: number }> = ({ rating, motion, height }) => {
  const { t } = useTranslation();
  const [openedAt] = useState(() => Date.now());
  if (rating.status === 'rated') return <Pill change={rating.change} newRating={rating.newRating} motion={motion} height={height} openedAt={openedAt} />;
  if (rating.status === 'unavailable') return <View style={{ height }} />;
  return <View style={[styles.quiet, { minHeight: height }]}><Text testID="result-rating" style={styles.note}>{t(rating.status === 'waiting' ? 'online.ratingWaiting' : 'online.ratingUnrated')}</Text></View>;
};

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18 },
  change: { fontWeight: '800' },
  rating: { color: colors.text, fontSize: 17, fontWeight: '600', fontVariant: ['tabular-nums'] },
  quiet: { justifyContent: 'center' },
  note: { color: colors.text2, fontSize: 14, textAlign: 'center' },
});
