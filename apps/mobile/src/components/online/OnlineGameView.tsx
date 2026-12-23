import { useEffect, useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { ChatCode } from '@ultimate-tricki/game-core';
import { colors } from '@ultimate-tricki/ui';
import type { GameState, Player } from '@ultimate-tricki/types';
import type { ConnectionStatus } from '../../types/network.types';
import { useNetworkStore } from '../../stores/network.store';
import { usePrefsStore } from '../../stores/prefsStore';
import { ClockValue } from '../match/CardValue';
import { MatchOptionsSheet } from '../match/MatchOptionsSheet';
import { MatchView, type MatchPlayer } from '../match/MatchView';
import { QuickChatSheet } from '../chat/QuickChatSheet';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { ListRow } from '../ui/ListGroup';
import { useBackInterceptor } from '../../hooks/useBackInterceptor';
import { useChatBubbles } from '../../hooks/useChatBubbles';
import { useLeaveConfirm } from '../../hooks/useLeaveConfirm';
import { useMatchProfiles } from '../../hooks/useMatchProfiles';
import { afterSheet } from '../../utils/afterSheet';
import { RatedBadge, RatedMismatch } from './RatedBadge';
import { formatClock } from './styles';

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
  onChat: (code: ChatCode) => void;
  onResign: () => void;
}

export const OnlineGameView: FC<Props> = ({ game, mySide, playerX, playerO, timeX, timeO, unlimited, status, onMove, onTick, onChat, onResign }) => {
  const { t } = useTranslation();
  const [sheet, setSheet] = useState<'chat' | 'options' | null>(null);
  const cooling = useNetworkStore((s) => s.chatCooling);
  const profiles = useMatchProfiles();
  const bubbles = useChatBubbles();
  // This view only exists while the match runs, so a result arriving under the question unmounts it.
  const resign = useLeaveConfirm(usePrefsStore((s) => s.confirmResign), onResign);
  // Registered after the screen's own interceptor, so Back closes this question before "leave match".
  useBackInterceptor(resign.dismiss);

  useEffect(() => {
    const timer = setInterval(onTick, 1000);
    return () => clearInterval(timer);
  }, [onTick]);

  const offline = status !== 'connected';
  const close = (): void => setSheet(null);

  const player = (side: Player, mine: boolean): MatchPlayer => {
    const profile = mine ? profiles.mine : profiles.rival;
    const active = game.turn === side;
    const time = side === 'X' ? timeX : timeO;
    return {
      side,
      name: side === 'X' ? playerX : playerO,
      subtitle: active ? t(mine ? 'match.yourTurn' : 'match.rivalTurn') : profile?.rating != null ? String(profile.rating) : t('match.player', { side }),
      avatarUrl: profile?.avatarUrl,
      value: <ClockValue time={time} unlimited={unlimited} active={active} />,
      valueLabel: unlimited ? t('online.none') : formatClock(time),
      message: mine ? bubbles.mine : bubbles.rival,
    };
  };
  const mine: Player = mySide ?? 'X';

  return (
    <>
      <MatchView
        game={game}
        rival={player(mine === 'X' ? 'O' : 'X', false)}
        me={player(mine, true)}
        highlight={game.turn}
        canInteract={game.turn === mySide && !offline}
        notice={offline ? t(status === 'error' ? 'online.connectionError' : 'online.connectionLost') : null}
        onMove={onMove}
        dock={[
          { icon: 'chat', label: t('match.chat'), onPress: () => setSheet('chat'), disabled: offline || cooling },
          { icon: 'sliders', label: t('match.options'), onPress: () => setSheet('options') },
        ]}
      />
      <QuickChatSheet visible={sheet === 'chat' && !offline} onClose={close} onSend={onChat} />
      <MatchOptionsSheet visible={sheet === 'options'} title={t('match.options')} onClose={close} info={<><RatedBadge /><RatedMismatch /></>}>
        <View style={styles.exit}>
          <ListRow icon="flag" label={t('online.resign')} danger onPress={() => { close(); afterSheet(resign.requestLeave); }} />
        </View>
      </MatchOptionsSheet>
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

const styles = StyleSheet.create({
  exit: { marginTop: 6, paddingTop: 6, marginHorizontal: -16, borderTopWidth: 1, borderTopColor: colors.border },
});
