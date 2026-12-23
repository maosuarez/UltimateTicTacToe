import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, StyleSheet, Text, View } from 'react-native';
import type { Player } from '@ultimate-tricki/types';
import { colors } from '@ultimate-tricki/ui';
import { appear, between, useEnter, type Motion } from '../../hooks/useEnter';
import type { BotLevel } from '../../services/ai/bots';
import { PlayerAvatar } from '../match/PlayerAvatar';

export interface ResultPlayer {
  side: Player;
  name: string;
  boards: number;
  avatarUrl?: string | null;
  bot?: BotLevel | null;
}

interface Props {
  /** The player on the phone, or X when both are. */
  left: ResultPlayer;
  right: ResultPlayer;
  winner: Player | 'draw';
  size: number;
  motion: Motion;
}

/** Boards won by each player, between their pictures. */
export const ResultScore: FC<Props> = ({ left, right, winner, size, motion }) => {
  const { t } = useTranslation();
  const value = useEnter(motion, 1350, 400);
  const face = (p: ResultPlayer) => (
    <View style={winner !== 'draw' && winner !== p.side && styles.beaten}>
      <PlayerAvatar name={p.name} side={p.side} size={size} avatarUrl={p.avatarUrl} bot={p.bot} />
    </View>
  );
  const number = { fontSize: size * 0.68 };
  return (
    <Animated.View
      accessible
      accessibilityLabel={t('result.score', { left: left.name, a: left.boards, right: right.name, b: right.boards })}
      style={[styles.row, { opacity: appear(value), transform: [{ translateY: between(value, 16, 0) }] }]}
    >
      {face(left)}
      <Text style={[styles.number, number]} maxFontSizeMultiplier={1.2}>{left.boards}</Text>
      <Text style={[styles.dash, number]} maxFontSizeMultiplier={1.2}>–</Text>
      <Text style={[styles.number, number]} maxFontSizeMultiplier={1.2}>{right.boards}</Text>
      {face(right)}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  beaten: { opacity: 0.6 },
  number: { color: colors.text, fontWeight: '800' },
  dash: { color: colors.text3 },
});
