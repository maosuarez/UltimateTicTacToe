import { useEffect, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import type { GameState, Player } from '@ultimate-tricki/types';
import type { ConnectionStatus } from '../../types/network.types';
import { Board } from '../game/Board';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { FormScreen } from '../ui/FormScreen';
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

// Height of what the screen shows besides the board: the clocks and the turn above it,
// the badge row over it and the action below, with their padding.
const BOARD_CHROME = { width: 12, height: (8 + 48 + 8 + 28 + 8) + (18 + 8) + (12 + 48 + 16) };

const PlayerClock: FC<{ side: Player; name: string; time: number; active: boolean; unlimited: boolean }> = ({ side, name, time, active, unlimited }) => (
  <View style={[s.row, { flex: 1, height: 48, paddingHorizontal: 10, borderRadius: radii.md, borderWidth: active ? 2 : 1, borderColor: active ? colors.blue : colors.border, backgroundColor: colors.card }]}>
    <Mark player={side} size={18} />
    <Text style={[s.body, { flex: 1 }]} numberOfLines={1}>{name}</Text>
    <Text style={{ color: time <= 30 && !unlimited ? colors.redHi : colors.text, fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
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
    const timer = setInterval(onTick, 1000);
    return () => clearInterval(timer);
  }, [onTick]);

  const myTurn = game.turn === mySide;
  const offline = status !== 'connected';

  return (
    <>
      <FormScreen
        contentStyle={s.game}
        header={
          <View style={{ gap: 8, paddingHorizontal: 12, paddingVertical: 8 }}>
            <View style={s.row}>
              <PlayerClock side="X" name={playerX} time={timeX} active={game.turn === 'X'} unlimited={unlimited} />
              <PlayerClock side="O" name={playerO} time={timeO} active={game.turn === 'O'} unlimited={unlimited} />
            </View>
            {/* No move is possible while offline, so the notice takes the place of the turn and the board stays put. */}
            <Text
              style={[s.h2, { lineHeight: 28, textAlign: 'center', color: offline ? colors.redHi : myTurn ? colors.blueHi : colors.text2 }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              accessibilityLiveRegion="polite"
            >
              {offline ? t(status === 'error' ? 'online.connectionError' : 'online.connectionLost') : t(myTurn ? 'online.yourTurn' : 'online.opponentTurn')}
            </Text>
          </View>
        }
        footer={<Button kind="secondary" label={t('online.resign')} onPress={resign.requestLeave} />}
      >
        <View style={[s.row, { justifyContent: 'center' }]}>
          <Text style={s.caption}>{t('online.onlineDot')}</Text>
          <RatedBadge />
        </View>
        <RatedMismatch />
        <Board game={game} canInteract={myTurn && !offline} onMove={onMove} chrome={BOARD_CHROME} />
      </FormScreen>
      <ConfirmDialog
        visible={resign.open}
        title={t('online.resignTitle')}
        message={t('online.resignBody')}
        confirmLabel={t('online.resign')}
        cancelLabel={t('common.keepPlaying')}
        onConfirm={resign.confirmLeave}
        onCancel={resign.stay}
      />
    </>
  );
};
