import { useState, type FC } from 'react';
import { View, Text, Pressable, Share, Platform, StyleSheet } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import type { ChatItem } from '../../stores/network.store';
import type { ConnectionStatus, RoomPlayer } from '../../types/network.types';
import { FormScreen } from '../ui/FormScreen';
import { touchBox } from '../../theme/touch';
import { ChatPanel } from './ChatPanel';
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
  onChat: (text: string) => void;
  onLeave: () => void;
}

const STATUS_LABEL: Record<ConnectionStatus, string> = {
  idle: 'Idle',
  connecting: 'Connecting…',
  connected: 'Connected',
  disconnected: 'Disconnected — reconnecting…',
  error: 'Connection error — reconnecting…',
};

async function copyCode(code: string): Promise<boolean> {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
    await navigator.clipboard.writeText(code);
    return true;
  }
  await Share.share({ message: code });
  return false;
}

export const RoomLobby: FC<Props> = ({ roomCode, status, players, myPlayerId, isHost, chatItems, listingFailed = false, onReady, onStart, onChat, onLeave }) => {
  const [copied, setCopied] = useState(false);
  const me = players.find((p) => p.playerId === myPlayerId);
  const allReady = players.length >= 2 && players.every((p) => p.ready);
  const dot = status === 'connected' ? colors.green : status === 'connecting' ? colors.amber : colors.red;

  return (
    <FormScreen contentStyle={styles.content}>
      <View style={s.card}>
        <Text style={s.label}>Room code</Text>
        <Pressable style={styles.code} onPress={() => void copyCode(roomCode).then((ok) => setCopied(ok))} accessibilityRole="button" accessibilityLabel={`Copy room code ${roomCode}`}>
          <Text style={{ color: colors.text, fontSize: 32, fontWeight: '800', letterSpacing: 2 }}>{roomCode}</Text>
        </Pressable>
        <Text style={s.caption}>{copied ? 'Copied!' : 'Tap the code to copy / share it with your opponent.'}</Text>
        <View style={s.row}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dot }} />
          <Text style={s.caption}>{STATUS_LABEL[status]}</Text>
          <RatedBadge />
        </View>
        <RatedNotice />
        {listingFailed && <Text style={s.caption} accessibilityRole="alert">This room could not be listed publicly. Share the code to invite someone.</Text>}
      </View>

      <View style={s.card}>
        <Text style={s.label}>Players</Text>
        {players.map((p) => (
          <View key={p.playerId} style={[s.row, { justifyContent: 'space-between' }]}>
            <Text style={s.body}>
              {p.name} ({p.side ?? '?'}){p.playerId === myPlayerId ? ' · you' : ''}{p.isHost ? ' · host' : ''}
            </Text>
            <Text style={{ color: p.ready ? colors.green : colors.text3, fontSize: 12 }}>{p.ready ? 'Ready' : 'Not ready'}</Text>
          </View>
        ))}
        {players.length === 0 && !isHost && <Text style={s.caption}>Looking for the room…</Text>}
        {players.length < 2 && (players.length > 0 || isHost) && <Text style={s.caption}>Waiting for an opponent to join…</Text>}
      </View>

      {players.length >= 2 && (
        <Pressable style={s.btn} onPress={() => onReady(!me?.ready)} accessibilityRole="button">
          <Text style={s.btnText}>{me?.ready ? 'Cancel ready' : "I'm ready"}</Text>
        </Pressable>
      )}
      {isHost && (
        <Pressable style={[s.btn, !allReady && s.disabled]} disabled={!allReady} onPress={onStart} accessibilityRole="button">
          <Text style={s.btnText}>Start game</Text>
        </Pressable>
      )}

      <ChatPanel items={chatItems} onSend={onChat} />

      <Pressable style={s.btnSecondary} onPress={onLeave} accessibilityRole="button">
        <Text style={s.btnSecondaryText}>Leave room</Text>
      </Pressable>
    </FormScreen>
  );
};

const styles = StyleSheet.create({ content: { padding: 16, gap: 14 }, code: touchBox });
