// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { buildSampleGame, initGame, timed } from '@ultimate-tricki/game-core';
import type { ModalName, ScreenName } from '@ultimate-tricki/types';
import '@/services/i18n';
import type { RemoteMatch } from '@/types/match.types';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { useRatingResultStore } from '@/stores/ratingResult.store';
import { useUserStore } from '@/stores/userStore';
import { GameScreenHost } from '../GameScreenHost';

const saveMatch = vi.fn();
const saveMatchMoves = vi.fn();
const findMatch = vi.fn();
vi.mock('@/services/supabase.service', () => ({
  supabaseService: { matches: {
    saveMatch: (...a: unknown[]) => saveMatch(...a),
    saveMatchMoves: (...a: unknown[]) => saveMatchMoves(...a),
    findMatch: (...a: unknown[]) => findMatch(...a),
  } },
}));
const playMove = vi.fn();
const playWin = vi.fn();
vi.mock('@/services/audio.service', () => ({ playMove: () => playMove(), playSubBoardCapture: () => playMove(), playWin: () => playWin() }));
vi.mock('@/hooks/useAIAgent', () => ({ useAIAgent: () => ({ requestMove: vi.fn(), startError: null }) }));
vi.mock('@/hooks/useAgentTurn', () => ({ useAgentTurn: () => ({ isThinking: false }) }));
vi.mock('@/hooks/useAgentGame', () => ({ useAgentGame: () => ({ isThinking: false }) }));

const sample = buildSampleGame();
const COLORS = { blueColor: '#3B82F6', redColor: '#EF4444' };

/** Mirrors App: a screen, the modal the game opens, and the replay in between. */
function Shell(): React.ReactElement {
  const [screen, setScreen] = useState<ScreenName>('game');
  const [modal, setModal] = useState<ModalName>(null);
  const go = (s: ScreenName): void => { setModal(null); setScreen(s); };
  return (
    <div>
      <GameScreenHost screen={screen} replayFrom="game" navigate={go} openModal={setModal} {...COLORS} />
      <div data-testid="modal">{modal ?? 'none'}</div>
      <button onClick={() => go('replay')}>to-replay</button>
      <button onClick={() => go('game')}>back</button>
      <button onClick={() => go('home')}>to-home</button>
    </div>
  );
}

function finish(mode: 'local' | 'ai' | 'online'): void {
  act(() => {
    useGameStore.setState({
      game: { ...sample, history: sample.history.map((m) => ({ ...m })) },
      gameWinner: 'X', terminationReason: 'grid_victory', mode,
    });
  });
}

function viewReplayTwice(): void {
  for (let i = 0; i < 2; i++) {
    fireEvent.click(screen.getByText('to-replay'));
    fireEvent.click(screen.getByText('back'));
  }
}

beforeEach(() => {
  saveMatch.mockReset().mockResolvedValue({ id: 'saved-1' });
  saveMatchMoves.mockReset().mockResolvedValue(undefined);
  findMatch.mockReset();
  playMove.mockReset();
  playWin.mockReset();
  useUserStore.setState({
    session: { userId: 'acc' } as never, isGuest: false, profile: { id: 'acc', rating: 1024 } as never,
    refreshAfterMatch: vi.fn().mockResolvedValue(undefined) as never, error: null,
  });
  useNetworkStore.getState().reset();
  useRatingResultStore.getState().clear();
});
afterEach(cleanup);

describe('GameScreenHost', () => {
  it.each(['local', 'ai'] as const)('a signed-in %s game is saved once across View Replay and Back', (mode) => {
    useGameStore.setState({ ...useGameStore.getState(), game: initGame(), gameWinner: null, mode, isActive: true, timeControl: timed(300), aiAgentId: mode === 'ai' ? 'builtin.flat_mc.easy' : null, customModelIr: null });
    render(<Shell />);
    finish(mode);
    expect(saveMatch).toHaveBeenCalledTimes(1);
    viewReplayTwice();
    expect(saveMatch).toHaveBeenCalledTimes(1);
  });

  it('an online game against a guest is saved once', () => {
    useGameStore.setState({ game: initGame(), gameWinner: null, mode: 'online', isActive: true, timeControl: timed(300) });
    useNetworkStore.setState({ isHost: true, wasAuthoritative: false, mySide: 'X' });
    render(<Shell />);
    finish('online');
    expect(saveMatch).toHaveBeenCalledTimes(1);
    viewReplayTwice();
    expect(saveMatch).toHaveBeenCalledTimes(1);
  });

  it('a rated online result keeps its rating change after Back', async () => {
    const stored: RemoteMatch = {
      id: 'm1', mode: 'online', playerXId: 'acc', playerOId: 'other', playerXName: 'A', playerOName: 'B', result: 'x_wins',
      totalMoves: 3, durationSeconds: 10, ratingChangeX: 12, ratingChangeO: -12, startedAt: '', endedAt: '', createdAt: '', isRated: true,
    };
    findMatch.mockResolvedValue(stored);
    useGameStore.setState({ game: initGame(), gameWinner: null, mode: 'online', isActive: true, timeControl: timed(300) });
    useNetworkStore.setState({ activeMatchId: 'm1', wasAuthoritative: true, mySide: 'X' });
    render(<Shell />);
    useNetworkStore.setState({ activeMatchId: null });
    finish('online');
    await act(async () => { await Promise.resolve(); });
    const before = useRatingResultStore.getState().result;
    expect(before).not.toBeNull();
    viewReplayTwice();
    await act(async () => { await Promise.resolve(); });
    expect(useRatingResultStore.getState().result).toEqual(before);
    expect(findMatch).toHaveBeenCalledTimes(1);
  });

  it('does not play the move sound again, and reopens the result window on Back', () => {
    useGameStore.setState({ game: initGame(), gameWinner: null, mode: 'local', isActive: true, timeControl: timed(300) });
    render(<Shell />);
    finish('local');
    const sounds = playMove.mock.calls.length;
    expect(playWin).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('modal')).toHaveTextContent('victory');
    fireEvent.click(screen.getByText('to-replay'));
    expect(screen.getByTestId('modal')).toHaveTextContent('none');
    fireEvent.click(screen.getByText('back'));
    expect(playMove).toHaveBeenCalledTimes(sounds);
    expect(playWin).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('modal')).toHaveTextContent('victory');
  });

  it('hides the game and makes it inert while the replay is open, and drops it when leaving', () => {
    useGameStore.setState({ game: initGame(), gameWinner: null, mode: 'local', isActive: true, timeControl: timed(300) });
    const { container } = render(<Shell />);
    finish('local');
    fireEvent.click(screen.getByText('to-replay'));
    const host = container.querySelector('[inert]');
    expect(host).not.toBeNull();
    expect(host).toHaveStyle({ display: 'none' });
    fireEvent.click(screen.getByText('to-home'));
    expect(container.querySelector('[inert]')).toBeNull();
    expect(screen.queryByText('Resign')).toBeNull();
  });
});
