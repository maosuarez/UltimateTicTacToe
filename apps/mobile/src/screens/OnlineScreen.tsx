// Online multiplayer screen. Ported from apps/web/src/app/online/page.tsx —
// same room lifecycle (create/join/lobby/playing) driven by useOnlineGame,
// which speaks the identical Web PubSub protocol as desktop/web (mobile-
// native spec: "Multiplayer and Cloud Sync Parity").
import { useState, type FC } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { useGameStore } from '../stores/gameStore';
import { useNetworkStore } from '../stores/network.store';
import { useOnlineGame } from '../hooks/useOnlineGame';
import { Board } from '../components/game/Board';
import { Mark } from '../components/game/Mark';
import type { Screen } from '../types/navigation.types';

interface OnlineScreenProps {
  onNavigate: (screen: Screen) => void;
}

export const OnlineScreen: FC<OnlineScreenProps> = ({ onNavigate }) => {
  const [playerName, setPlayerName] = useState('Player');
  const [joinCode, setJoinCode] = useState('');
  const [started, setStarted] = useState(false);

  const { status, roomCode, mySide, players, phase, myPlayerId, isHost } = useNetworkStore();
  const { game, playerX, playerO, gameWinner, makeMove } = useGameStore();
  const { createRoom, joinRoom, sendReady, sendStartGame, sendMove, cleanupRoom, reset } = useOnlineGame(() => setStarted(true));

  const me = players.find((p) => p.playerId === myPlayerId);
  const allReady = players.length >= 2 && players.every((p) => p.ready);

  const handleLeave = (): void => {
    cleanupRoom();
    reset();
    setStarted(false);
    onNavigate('home');
  };

  if (phase === 'playing' && started) {
    const statusText =
      gameWinner === 'draw'
        ? "It's a draw!"
        : gameWinner === 'X'
        ? `${playerX} wins!`
        : gameWinner === 'O'
        ? `${playerO} wins!`
        : game.turn === mySide
        ? 'Your turn'
        : "Opponent's turn";

    return (
      <View style={styles.page}>
        <View style={styles.statusRow}>
          {gameWinner === null && <Mark player={game.turn} size={22} />}
          <Text style={styles.h2}>{statusText}</Text>
        </View>

        <Board
          game={game}
          canInteract={gameWinner === null && game.turn === mySide}
          onMove={(sb, cell) => {
            makeMove(sb, cell);
            sendMove(sb, cell);
          }}
        />

        <Pressable style={styles.btnSecondary} onPress={handleLeave}>
          <Text style={styles.btnSecondaryText}>Leave room</Text>
        </Pressable>
      </View>
    );
  }

  if (roomCode) {
    return (
      <View style={styles.page}>
        <Text style={styles.h1}>Room {roomCode}</Text>
        <Text style={styles.body}>Status: {status}</Text>
        <Text style={styles.caption}>Share this code with your opponent so they can join.</Text>
        {players.map((p) => (
          <Text key={p.playerId} style={styles.body}>
            {p.name} ({p.side ?? '?'}){p.isHost ? ' — host' : ''} — {p.ready ? 'ready' : 'not ready'}
          </Text>
        ))}
        {players.length < 2 && <Text style={styles.caption}>Waiting for an opponent to join…</Text>}
        {players.length >= 2 && (
          <Pressable style={styles.btn} onPress={() => sendReady(!me?.ready)}>
            <Text style={styles.btnText}>{me?.ready ? 'Cancel ready' : "I'm ready"}</Text>
          </Pressable>
        )}
        {isHost && (
          <Pressable style={[styles.btn, !allReady && { opacity: 0.5 }]} disabled={!allReady} onPress={sendStartGame}>
            <Text style={styles.btnText}>Start game</Text>
          </Pressable>
        )}
        <Pressable style={styles.btnSecondary} onPress={handleLeave}>
          <Text style={styles.btnSecondaryText}>Cancel</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <Text style={styles.h1}>Online Multiplayer</Text>
      <View style={styles.form}>
        <Text style={styles.label}>Your name</Text>
        <TextInput style={styles.input} value={playerName} onChangeText={setPlayerName} placeholderTextColor={colors.text3} />

        <Pressable style={styles.btn} onPress={() => createRoom(playerName.trim() || 'Player')}>
          <Text style={styles.btnText}>Create room</Text>
        </Pressable>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="Room code"
            placeholderTextColor={colors.text3}
            value={joinCode}
            onChangeText={(t) => setJoinCode(t.toUpperCase())}
            autoCapitalize="characters"
          />
          <Pressable
            style={[styles.btnSecondary, !joinCode.trim() && { opacity: 0.5 }]}
            disabled={!joinCode.trim()}
            onPress={() => joinRoom(joinCode.trim(), playerName.trim() || 'Player')}
          >
            <Text style={styles.btnSecondaryText}>Join</Text>
          </Pressable>
        </View>

        <Text style={styles.caption}>
          Requires EXPO_PUBLIC_MQTT_* to be configured (see .env.example) — the same MQTT
          broker used by the desktop and web apps.
        </Text>

        <Pressable onPress={() => onNavigate('home')}>
          <Text style={styles.link}>&larr; Home</Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  form: { width: '100%', maxWidth: 320, gap: 12 },
  h1: { color: colors.text, fontSize: 24, fontWeight: '700' },
  h2: { color: colors.text, fontSize: 18, fontWeight: '600' },
  body: { color: colors.text, fontSize: 14 },
  label: { color: colors.text3, fontSize: 12, textTransform: 'uppercase' },
  caption: { color: colors.text3, fontSize: 12, textAlign: 'center' },
  input: {
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    color: colors.text,
    padding: 10,
  },
  btn: { backgroundColor: colors.blue, borderRadius: radii.sm, paddingVertical: 12, paddingHorizontal: 20, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '600' },
  btnSecondary: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingVertical: 12,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  btnSecondaryText: { color: colors.text },
  link: { color: colors.text2, textAlign: 'center' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
