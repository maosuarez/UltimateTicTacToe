import { useEffect, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import type { GameState, Player } from '@ultimate-tricki/types';
import type { ConnectionStatus } from '../../types/network.types';
import { Board } from '../game/Board';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { useLeaveConfirm } from '../../hooks/useLeaveConfirm';
import { useBackInterceptor } from '../../hooks/useBackInterceptor';
import { Mark } from '../game/Mark';
import { RatedBadge, RatedMismatch } from './RatedBadge';
import { onlineStyles as s, formatClock } from './styles';

interface Props {
  game: GameState;
  mySide: Player | null;
  playerX: string;
  playerO: string;
  timeX: number;
  timeO: number;
  unlimited: boolean;
  status: ConnectionStatus;
  onMove: (sb: number, cell: number) => void;
  onTick: () => void;
  onResign: () => void;
}

// Height of what the screen shows besides the board: clocks, badge row, turn text, resign
// button, the gaps between them and the vertical padding. The offline banner is added when shown.
const BOARD_CHROME_HEIGHT = 40 + 16 + 22 + 44 + 4 * 10 + 24;
const OFFLINE_BANNER = 34 + 10;

const PlayerClock: FC<{ side: Player; name: string; time: number; active: boolean; unlimited: boolean }> = ({ side, name, time, active, unlimited }) => (
  <View style={[s.row, { flex: 1, padding: 8, borderRadius: 10, borderWidth: 1, borderColor: active ? colors.blue : colors.border, backgroundColor: colors.card }]}>
    <Mark player={side} size={18} />
    <Text style={[s.body, { flex: 1 }]} numberOfLines={1}>{name}</Text>
    <Text style={{ color: time <= 30 && !unlimited ? colors.redHi : colors.text, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
      {unlimited ? '∞' : formatClock(time)}
    </Text>
  </View>
);

export const OnlineGameView: FC<Props> = ({ game, mySide, playerX, playerO, timeX, timeO, unlimited, status, onMove, onTick, onResign }) => {
  const { t } = useTranslation();
  // This view only exists while the match runs, so a result arriving under the question unmounts it.
  const resign = useLeaveConfirm(true, onResign);
  // Registered after the screen's own interceptor, so Back closes this question before "leave match".
  useBackInterceptor(resign.dismiss);

  useEffect(() => {
    const t = setInterval(onTick, 1000);
    return () => clearInterval(t);
  }, [onTick]);

  const myTurn = game.turn === mySide;
  const offline = status !== 'connected';

  return (
    <ScrollView style={s.scroll} contentContainerStyle={s.game} keyboardShouldPersistTaps="handled">
      {offline && (
        <View style={{ backgroundColor: colors.redDim, borderRadius: 8, padding: 8 }}>
          <Text style={{ color: colors.redHi, textAlign: 'center', fontSize: 13 }}>
            {status === 'error' ? t('online.connectionError') : t('online.connectionLost')}
          </Text>
        </View>
      )}
      <View style={s.row}>
        <PlayerClock side="X" name={playerX} time={timeX} active={game.turn === 'X'} unlimited={unlimited} />
        <PlayerClock side="O" name={playerO} time={timeO} active={game.turn === 'O'} unlimited={unlimited} />
      </View>
      <View style={[s.row, { justifyContent: 'center' }]}>
        <Text style={s.caption}>{t('online.onlineDot')}</Text>
        <RatedBadge />
      </View>
      <RatedMismatch />
      <Text style={[s.h2, { textAlign: 'center', color: myTurn ? colors.blueHi : colors.text2 }]}>
        {myTurn ? t('online.yourTurn') : t('online.opponentTurn')}
      </Text>

      <Board game={game} canInteract={myTurn && !offline} onMove={onMove} chrome={{ width: 12, height: BOARD_CHROME_HEIGHT + (offline ? OFFLINE_BANNER : 0) }} />

      <Pressable style={s.btnSecondary} onPress={resign.requestLeave} accessibilityRole="button">
        <Text style={s.btnSecondaryText}>{t('online.resign')}</Text>
      </Pressable>
      <ConfirmDialog
        visible={resign.open}
        title={t('online.resignTitle')}
        message={t('online.resignBody')}
        confirmLabel={t('online.resign')}
        cancelLabel={t('common.keepPlaying')}
        onConfirm={resign.confirmLeave}
        onCancel={resign.stay}
      />
    </ScrollView>
  );
};
