// Local PvP (hot-seat) screen. Ported from apps/web/src/app/play/page.tsx —
// same game loop via useGameStore/@ultimate-tricki/game-core, plus a local
// match-history save (storage.service, AsyncStorage — mobile-native spec's
// "Native Storage Adapter for Mobile") and an optional cloud save when
// signed in (parity with apps/web's Supabase save-to-account flow).
import { useState, type FC } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { timed } from '@ultimate-tricki/game-core';
import { colors, radii } from '@ultimate-tricki/ui';
import { useGameStore } from '../stores/gameStore';
import { useAuthSession } from '../hooks/useAuthSession';
import { supabaseService, isSupabaseConfigured, newId } from '../services/supabase.service';
import { storageService } from '../services/storage.service';
import { FormScreen } from '../components/ui/FormScreen';
import { Board } from '../components/game/Board';
import { Mark } from '../components/game/Mark';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { useLeaveConfirm } from '../hooks/useLeaveConfirm';
import { useBackInterceptor } from '../hooks/useBackInterceptor';
import { touchBox, touchField, touchLink } from '../theme/touch';
import type { Screen } from '../types/navigation.types';

interface LocalPlayScreenProps {
  onNavigate: (screen: Screen) => void;
}

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

export const LocalPlayScreen: FC<LocalPlayScreenProps> = ({ onNavigate }) => {
  const { session } = useAuthSession();
  const { game, playerX, playerO, gameWinner, isActive, startLocalGame, makeMove, resetGame } = useGameStore();
  const [nameX, setNameX] = useState('Player X');
  const [nameO, setNameO] = useState('Player O');
  const [localSaveState, setLocalSaveState] = useState<SaveState>('idle');
  const [cloudSaveState, setCloudSaveState] = useState<SaveState>('idle');

  // Nothing to lose on an empty or finished board, so no confirmation there.
  const inProgress = isActive && gameWinner === null && game.history.length > 0;
  const leaveConfirm = useLeaveConfirm(inProgress, () => {
    resetGame();
    onNavigate('home');
  });
  // On the setup form Back is left to App (home); in a game it leaves via the confirmation.
  useBackInterceptor(() => {
    if (leaveConfirm.dismiss()) return true;
    if (!isActive) return false;
    leaveConfirm.requestLeave();
    return true;
  });

  const handleStart = (): void => {
    startLocalGame(nameX.trim() || 'Player X', nameO.trim() || 'Player O', timed(300));
    setLocalSaveState('idle');
    setCloudSaveState('idle');
  };

  // Every finished local game is recorded on-device via the mobile-native
  // storage adapter, independent of whether the player is signed in.
  const handleSaveLocalHistory = async (): Promise<void> => {
    if (gameWinner === null) return;
    setLocalSaveState('saving');
    try {
      await storageService.appendMatchHistory({
        id: newId(),
        playerXName: playerX,
        playerOName: playerO,
        result: gameWinner === 'draw' ? 'draw' : gameWinner === 'X' ? 'x' : 'o',
        totalMoves: game.history.length,
        playedAt: new Date().toISOString(),
      });
      setLocalSaveState('saved');
    } catch {
      setLocalSaveState('error');
    }
  };

  const handleSaveToCloud = async (): Promise<void> => {
    if (!session || gameWinner === null) return;
    setCloudSaveState('saving');
    try {
      await supabaseService.matches.saveMatch({
        id: newId(),
        mode: 'local',
        playerXId: session.userId,
        playerOId: null,
        playerXName: playerX,
        playerOName: playerO,
        result: gameWinner === 'draw' ? 'draw' : gameWinner === 'X' ? 'x_wins' : 'o_wins',
        totalMoves: game.history.length,
        durationSeconds: 0,
        startedAt: useGameStore.getState().startedAt ?? new Date().toISOString(),
        endedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      });
      setCloudSaveState('saved');
    } catch (err) {
      console.error('[matches] saveMatch failed:', err);
      setCloudSaveState('error');
    }
  };

  if (!isActive) {
    return (
      <FormScreen contentStyle={styles.page}>
        <Text style={styles.h1} accessibilityRole="header">Local PvP</Text>
        <View style={styles.form}>
          <Text style={styles.label}>Player X name</Text>
          <TextInput style={styles.input} value={nameX} onChangeText={setNameX} placeholderTextColor={colors.text3} accessibilityLabel="Player X name" />
          <Text style={styles.label}>Player O name</Text>
          <TextInput style={styles.input} value={nameO} onChangeText={setNameO} placeholderTextColor={colors.text3} accessibilityLabel="Player O name" />
          <Pressable style={styles.btn} onPress={handleStart} accessibilityRole="button">
            <Text style={styles.btnText}>Start game</Text>
          </Pressable>
          <Pressable style={styles.link} onPress={() => onNavigate('home')} accessibilityRole="button">
            <Text style={styles.linkText}>&larr; Back to home</Text>
          </Pressable>
        </View>
      </FormScreen>
    );
  }

  const statusText =
    gameWinner === 'draw'
      ? "It's a draw!"
      : gameWinner === 'X'
      ? `${playerX} wins!`
      : gameWinner === 'O'
      ? `${playerO} wins!`
      : `${game.turn === 'X' ? playerX : playerO}'s turn`;

  return (
    <FormScreen contentStyle={styles.game}>
      <View style={styles.statusRow}>
        {gameWinner === null && <Mark player={game.turn} size={22} />}
        <Text style={styles.h2}>{statusText}</Text>
      </View>

      <Board game={game} canInteract={gameWinner === null} onMove={makeMove} chrome={BOARD_CHROME} />

      <View style={styles.actionsRow}>
        <Pressable style={styles.btnSecondary} onPress={resetGame} accessibilityRole="button">
          <Text style={styles.btnSecondaryText}>New game</Text>
        </Pressable>
        <Pressable style={styles.link} onPress={leaveConfirm.requestLeave} accessibilityRole="button">
          <Text style={styles.linkText}>&larr; Home</Text>
        </Pressable>
      </View>
      <ConfirmDialog
        visible={leaveConfirm.open}
        title="Leave this game?"
        message="The game in progress will be lost."
        confirmLabel="Leave"
        cancelLabel="Keep playing"
        onConfirm={leaveConfirm.confirmLeave}
        onCancel={leaveConfirm.stay}
      />

      {gameWinner !== null && (
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Pressable
            style={styles.btnSecondary}
            onPress={() => void handleSaveLocalHistory()}
            disabled={localSaveState === 'saving' || localSaveState === 'saved'}
            accessibilityRole="button"
          >
            <Text style={styles.btnSecondaryText}>
              {localSaveState === 'saved' ? 'Saved on this device' : localSaveState === 'saving' ? 'Saving…' : 'Save to device history'}
            </Text>
          </Pressable>

          {session ? (
            <Pressable
              style={styles.btn}
              onPress={() => void handleSaveToCloud()}
              disabled={cloudSaveState === 'saving' || cloudSaveState === 'saved'}
              accessibilityRole="button"
            >
              <Text style={styles.btnText}>
                {cloudSaveState === 'saved' ? 'Saved to account' : cloudSaveState === 'saving' ? 'Saving…' : 'Save to account'}
              </Text>
            </Pressable>
          ) : isSupabaseConfigured() ? (
            <Pressable style={styles.link} onPress={() => onNavigate('account')} accessibilityRole="link">
              <Text style={styles.linkText}>Sign in to save this match to your account</Text>
            </Pressable>
          ) : (
            <Text style={styles.caption}>Cloud history requires Supabase to be configured (see .env.example).</Text>
          )}
          {(localSaveState === 'error' || cloudSaveState === 'error') && (
            <Text style={[styles.caption, { color: colors.redHi }]}>Could not save match.</Text>
          )}
        </View>
      )}
    </FormScreen>
  );
};

// Space the game view keeps besides the board: padding, status row, gaps and the actions row.
const BOARD_CHROME = { width: 12, height: 24 + 28 + 12 + 12 + 44 };

const styles = StyleSheet.create({
  game: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 6, paddingVertical: 12 },
  page: { flexGrow: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', gap: 20, padding: 24 },
  form: { width: '100%', maxWidth: 320, gap: 12 },
  h1: { color: colors.text, fontSize: 24, fontWeight: '700' },
  h2: { color: colors.text, fontSize: 18, fontWeight: '600' },
  label: { color: colors.text3, fontSize: 12, textTransform: 'uppercase' },
  input: {
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    color: colors.text,
    padding: 10,
    ...touchField,
  },
  btn: { ...touchBox, backgroundColor: colors.blueFill, borderRadius: radii.sm, paddingVertical: 12, paddingHorizontal: 20, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '600' },
  btnSecondary: {
    ...touchBox,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingVertical: 12,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  btnSecondaryText: { color: colors.text },
  link: touchLink,
  linkText: { color: colors.text2, textAlign: 'center' },
  caption: { color: colors.text3, fontSize: 12, textAlign: 'center' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 28 },
  actionsRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
});
