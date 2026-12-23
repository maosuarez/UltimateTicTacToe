// The end of every match on the phone: the final board, who won and by how much, and
// what to play next. The board lands first, then the words, then the buttons.
import type { FC, ReactNode } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RatingResult } from '@ultimate-tricki/game-core';
import type { GameState, Player } from '@ultimate-tricki/types';
import { colors } from '@ultimate-tricki/ui';
import { useAnnounce } from '../../hooks/useAnnounce';
import { appear, between, useEnter } from '../../hooks/useEnter';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { GUTTER } from '../../theme/layout';
import { matchLayout } from '../../utils/matchLayout';
import { resultLayout } from '../../utils/resultLayout';
import type { Outcome } from '../../utils/resultText';
import { Confetti } from './Confetti';
import { ResultBoard } from './ResultBoard';
import { ResultFooter, type ResultAction } from './ResultFooter';
import { ResultGlow } from './ResultGlow';
import { ResultRating } from './ResultRating';
import { ResultScore, type ResultPlayer } from './ResultScore';

interface Props {
  game: GameState;
  winner: Player | 'draw';
  /** For whom: two players on one phone always see a victory. */
  outcome: Outcome;
  title: string;
  /** How it ended and how long it took, or what the rival wants. */
  line: string;
  left: ResultPlayer;
  right: ResultPlayer;
  /** Online only; null when there is nothing to say. */
  rating?: RatingResult | null;
  /** Something the player has to know, such as a match that was not saved. */
  notice?: ReactNode;
  primary: ResultAction;
  secondary: ResultAction | null;
  onHome: () => void;
  onViewBoard: () => void;
  /** False when the player comes back to it from the board. */
  animate?: boolean;
}

export const ResultView: FC<Props> = ({ game, winner, outcome, title, line, left, right, rating = null, notice, primary, secondary, onHome, onViewBoard, animate = true }) => {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReduceMotion();
  const motion = !animate ? false : reduced === null ? null : !reduced;
  const [width, height] = [windowWidth - insets.left - insets.right, windowHeight - insets.top - insets.bottom];
  const layout = resultLayout(width, height, rating !== null);
  const lost = outcome === 'loss';
  const word = useEnter(motion, lost ? 1000 : 1050, lost ? 600 : 500, lost ? undefined : Easing.out(Easing.back(1.4)));
  const text = useEnter(motion, 1500, 400);
  useAnnounce(`${title}. ${line}`);

  return (
    <View style={styles.root} testID="result">
      {winner !== 'draw' && <ResultGlow side={winner} won={!lost} motion={motion} />}
      <ScrollView style={styles.scroll} contentContainerStyle={[styles.content, { gap: layout.gap, paddingVertical: layout.pad }]} alwaysBounceVertical={false}>
        <ResultBoard game={game} motion={motion} size={layout.board} playSize={matchLayout(width, height).board.board} drop={Math.max(0, height * 0.16)} />
        <Animated.Text
          style={[styles.title, { fontSize: layout.title, lineHeight: Math.round(layout.title * 1.2), opacity: appear(word), transform: [lost ? { translateY: between(word, -34, 0) } : { scale: between(word, 2.3, 1) }] }]}
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
          numberOfLines={1}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={1.1}
        >
          {title}
        </Animated.Text>
        <ResultScore left={left} right={right} winner={winner} size={layout.avatar} motion={motion} />
        <Animated.View style={{ opacity: appear(text), transform: [{ translateY: between(text, 16, 0) }] }}>
          <Text style={styles.line} accessibilityLiveRegion="polite">{line}</Text>
        </Animated.View>
        {rating !== null && <ResultRating rating={rating} motion={motion} height={layout.rating} />}
        {notice}
      </ScrollView>
      <View style={styles.footer}>
        <ResultFooter primary={primary} secondary={secondary} onHome={onHome} onViewBoard={onViewBoard} heights={layout} motion={motion} />
      </View>
      {outcome === 'win' && motion === true && <Confetti top={layout.pad + layout.board * 0.75} fall={height} />}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: GUTTER },
  title: { color: colors.text, fontWeight: '800', letterSpacing: -0.5, textAlign: 'center' },
  line: { color: colors.text2, fontSize: 15, textAlign: 'center' },
  footer: { paddingHorizontal: 18, paddingBottom: 4, zIndex: 1 },
});
