import { useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable, Share, Platform, StyleSheet } from 'react-native';
import type { ChatCode } from '@ultimate-tricki/game-core';
import { colors } from '@ultimate-tricki/ui';
import type { ChatItem } from '../../stores/network.store';
import type { ConnectionStatus, RoomPlayer } from '../../types/network.types';
import { Button } from '../ui/Button';
import { FormScreen } from '../ui/FormScreen';
import { Icon } from '../ui/Icon';
import { ScreenHeader } from '../ui/ScreenHeader';
import { touchBox } from '../../theme/touch';
import { ChatPanel } from '../chat/ChatPanel';
import { RatedBadge, RatedNotice } from './RatedBadge';
import { onlineStyles as s } from './styles';

interface Props {
  roomCode: string;
  status: ConnectionStatus;
  players: RoomPlayer[];
  myPlayerId: string;
  isHost: boolean;
  chatItems: ChatItem[];
  /** A public room that could not be listed still works by code. */
  listingFailed?: boolean;
  onReady: (ready: boolean) => void;
  onStart: () => void;
  onChat: (code: ChatCode) => void;
  onLeave: () => void;
}

async function copyCode(code: string): Promise<boolean> {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
    await navigator.clipboard.writeText(code);
    return true;
  }
  await Share.share({ message: code });
  return false;
}

export const RoomLobby: FC<Props> = ({ roomCode, status, players, myPlayerId, isHost, chatItems, listingFailed = false, onReady, onStart, onChat, onLeave }) => {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const me = players.find((p) => p.playerId === myPlayerId);
  const allReady = players.length >= 2 && players.every((p) => p.ready);
  const dot = status === 'connected' ? colors.green : status === 'connecting' ? colors.amber : colors.red;

  return (
    <FormScreen
      contentStyle={s.content}
      header={<ScreenHeader title={t('lobby.roomCode')} subtitle={t(`lobby.status.${status}`)} onBack={onLeave} backLabel={t('lobby.leave')} right={<><View style={[styles.dot, { backgroundColor: dot }]} /><RatedBadge /></>} />}
      footer={
        <View style={s.row}>
          {players.length >= 2 && <Button kind={isHost && allReady ? 'secondary' : 'primary'} style={styles.action} label={me?.ready ? t('lobby.cancelReady') : t('lobby.imReady')} onPress={() => onReady(!me?.ready)} />}
          {isHost && (allReady || players.length < 2) && <Button style={styles.action} label={t('lobby.start')} disabled={!allReady} onPress={onStart} />}
          {!isHost && players.length < 2 && <Button kind="secondary" style={styles.action} label={t('lobby.leave')} onPress={onLeave} />}
        </View>
      }
    >
      <View style={[s.card, styles.tight]}>
        <Pressable style={({ pressed }) => [styles.code, pressed && { opacity: 0.7 }]} onPress={() => void copyCode(roomCode).then((ok) => setCopied(ok))} accessibilityRole="button" accessibilityLabel={t('lobby.copyCode', { code: roomCode })}>
          <Text style={styles.codeText}>{roomCode}</Text>
          <Icon name="share" color={colors.blueHi} />
        </Pressable>
        <Text style={s.caption} accessibilityLiveRegion="polite">{copied ? t('lobby.copied') : t('lobby.copyHint')}</Text>
        <RatedNotice />
        {listingFailed && <Text style={s.caption} accessibilityRole="alert">{t('lobby.notListed')}</Text>}
      </View>

      <View style={[s.card, styles.tight]}>
        {players.map((p) => (
          <View key={p.playerId} style={[s.row, { justifyContent: 'space-between' }]}>
            <Text style={[s.body, { flexShrink: 1 }]} numberOfLines={1}>
              {[p.side ? `${p.name} (${p.side})` : p.name, p.playerId === myPlayerId ? t('lobby.you') : '', p.isHost ? t('lobby.host') : ''].filter(Boolean).join(' · ')}
            </Text>
            <Text style={{ color: p.ready ? colors.green : colors.text2, fontSize: 14, fontWeight: '600' }}>{p.ready ? t('lobby.ready') : t('lobby.notReady')}</Text>
          </View>
        ))}
        {players.length === 0 && !isHost && <Text style={s.caption}>{t('lobby.lookingForRoom')}</Text>}
        {players.length < 2 && (players.length > 0 || isHost) && <Text style={s.caption}>{t('lobby.waiting')}</Text>}
      </View>

      <ChatPanel items={chatItems} disabled={status !== 'connected'} onSend={onChat} />
    </FormScreen>
  );
};

const styles = StyleSheet.create({
  code: { ...touchBox, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  codeText: { color: colors.text, fontSize: 32, fontWeight: '800', letterSpacing: 2 },
  tight: { paddingVertical: 10, gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 4 },
  action: { flex: 1, minHeight: 56 },
});
