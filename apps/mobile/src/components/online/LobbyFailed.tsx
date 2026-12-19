import type { FC } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import type { ConnectionFailure } from '../../types/network.types';
import { FormScreen } from '../ui/FormScreen';
import { onlineStyles as s } from './styles';

// Same wording and meaning as the web lobby (lobby.failed* / lobby.noHost*).
export const LOBBY_FAILED_TEXT = {
  failedTitle: 'Could not connect to the room',
  noHostTitle: 'Room not found or host is away',
  config: 'The game server could not be reached to start the connection. Check your network and try again.',
  broker: 'The game server did not respond. Check your network and try again.',
  no_host: 'Nobody answered in this room. Check the code, or ask the host to open the room again.',
  roomCode: 'Room code',
  retry: 'Retry',
  backToJoin: 'Back to Join',
  leaveRoom: 'Leave room',
} as const;

interface Props {
  reason: ConnectionFailure;
  roomCode: string;
  onRetry: () => void;
  onLeave: () => void;
}

/** The room cannot be used: says why, keeps the code, and offers Retry and a way back. */
export const LobbyFailed: FC<Props> = ({ reason, roomCode, onRetry, onLeave }) => {
  const noHost = reason === 'no_host';
  return (
    <FormScreen contentStyle={styles.content}>
      <View style={s.card}>
        <Text style={s.h2} accessibilityRole="header">{noHost ? LOBBY_FAILED_TEXT.noHostTitle : LOBBY_FAILED_TEXT.failedTitle}</Text>
        <Text style={styles.reason} accessibilityRole="alert">{LOBBY_FAILED_TEXT[reason]}</Text>
        <Text style={s.label}>{LOBBY_FAILED_TEXT.roomCode}</Text>
        <Text style={styles.code} accessibilityLabel={`${LOBBY_FAILED_TEXT.roomCode} ${roomCode}`}>{roomCode}</Text>
      </View>
      <Pressable style={s.btn} onPress={onRetry} accessibilityRole="button">
        <Text style={s.btnText}>{LOBBY_FAILED_TEXT.retry}</Text>
      </Pressable>
      <Pressable style={s.btnSecondary} onPress={onLeave} accessibilityRole="button">
        <Text style={s.btnSecondaryText}>{noHost ? LOBBY_FAILED_TEXT.backToJoin : LOBBY_FAILED_TEXT.leaveRoom}</Text>
      </Pressable>
    </FormScreen>
  );
};

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14 },
  reason: { color: colors.redHi, fontSize: 14 },
  code: { color: colors.text, fontSize: 28, fontWeight: '800', letterSpacing: 2 },
});
