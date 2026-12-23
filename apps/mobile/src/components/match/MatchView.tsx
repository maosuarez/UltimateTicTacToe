// The frame of every match on the phone: the rival's card, the board and my card glued
// together in the middle, the actions at the bottom, and a light from the side of who plays.
import type { FC, ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ChatCode } from '@ultimate-tricki/game-core';
import type { GameState, Player } from '@ultimate-tricki/types';
import { colors } from '@ultimate-tricki/ui';
import { usePrefsStore } from '../../stores/prefsStore';
import { useMoveInput } from '../../hooks/useMoveInput';
import { matchLayout } from '../../utils/matchLayout';
import { Board } from '../game/Board';
import { ChatBubble } from './ChatBubble';
import { MatchDock, type DockItem } from './MatchDock';
import { PlayerAvatar } from './PlayerAvatar';
import { PlayerCard } from './PlayerCard';
import { TurnGlow } from './TurnGlow';
import type { BotLevel } from '../../services/ai/bots';

export interface MatchPlayer {
  side: Player;
  name: string;
  subtitle: string;
  avatarUrl?: string | null;
  bot?: BotLevel | null;
  value: ReactNode;
  valueLabel: string;
  message?: ChatCode | null;
}

interface Props {
  game: GameState;
  over?: boolean;
  /** Above the board. */
  rival: MatchPlayer;
  /** Below it. */
  me: MatchPlayer;
  /** Who stands out: whose turn it is, or who won. */
  highlight: Player | null;
  canInteract: boolean;
  /** Why no move is possible now, over the board. */
  notice?: string | null;
  onMove: (sb: number, cell: number) => void;
  dock: DockItem[];
}

export const MatchView: FC<Props> = ({ game, over = false, rival, me, highlight, canInteract, notice = null, onMove, dock }) => {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const layout = matchLayout(width - insets.left - insets.right, height - insets.top - insets.bottom);
  const { pending, tap } = useMoveInput(game, onMove);
  const showLastMove = usePrefsStore((s) => s.highlightLastMove);
  const column = { width: layout.board.board };

  const card = (p: MatchPlayer, at: 'top' | 'bottom'): ReactNode => (
    <View style={styles.above}>
      <PlayerCard
        side={p.side}
        name={p.name}
        subtitle={p.subtitle}
        active={highlight === p.side}
        height={layout.card}
        covered={Boolean(p.message) && layout.bubbleRoom === 0}
        avatar={<PlayerAvatar name={p.name} side={p.side} size={Math.min(48, layout.card - 14)} avatarUrl={p.avatarUrl} bot={p.bot} />}
        value={p.value}
        valueLabel={p.valueLabel}
      />
      {p.message ? <ChatBubble code={p.message} at={at} room={layout.bubbleRoom} card={layout.card} /> : null}
    </View>
  );

  return (
    <View style={styles.root}>
      <TurnGlow side={rival.side} at="top" on={highlight === rival.side} />
      <TurnGlow side={me.side} at="bottom" on={highlight === me.side} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} alwaysBounceVertical={false}>
        <View style={[column, { gap: layout.gap, paddingTop: layout.pad }]}>
          {card(rival, 'top')}
          <View>
            <Board game={game} canInteract={canInteract} showTarget={!over} showLastMove={showLastMove} pending={pending} onMove={tap} chrome={layout.chrome} />
            {notice !== null && (
              <View style={styles.noticeBox} pointerEvents="none">
                <Text style={styles.notice} accessibilityRole="alert" accessibilityLiveRegion="assertive">{notice}</Text>
              </View>
            )}
          </View>
          {card(me, 'bottom')}
        </View>
      </ScrollView>
      <View style={[column, { paddingBottom: layout.pad }]}><MatchDock items={dock} height={layout.dock} /></View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center' },
  scroll: { flex: 1, alignSelf: 'stretch' },
  content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  // Messages leave their card and go over what is next to it.
  above: { zIndex: 1 },
  noticeBox: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center', padding: 20 },
  notice: { color: colors.text, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.red, borderRadius: 16, overflow: 'hidden', paddingHorizontal: 18, paddingVertical: 12, fontSize: 16, fontWeight: '600', textAlign: 'center' },
});
