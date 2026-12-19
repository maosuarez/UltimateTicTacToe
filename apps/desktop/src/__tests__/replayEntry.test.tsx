// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { buildSampleGame, reconstructBoardState, timed } from '@ultimate-tricki/game-core';
import type { ScreenName } from '@ultimate-tricki/types';
import '@/services/i18n';
import type { RemoteMatch } from '@/types/match.types';
import { useGameStore } from '@/stores/gameStore';
import { useReplayStore } from '@/stores/replayStore';
import { useReplayEntry } from '@/hooks/useReplayEntry';
import { ViewReplay } from '@/pages/ReplayPage';
import { ViewDashboard } from '@/pages/HomePage';
import { ViewHistory } from '@/pages/HistoryPage';
import { ViewReplays } from '@/pages/ReplaysPage';

const getMatchMoves = vi.fn();
vi.mock('@/services/supabase.service', () => ({
  supabaseService: { matches: { getMatchMoves: (...a: unknown[]) => getMatchMoves(...a) } },
}));

const sample = buildSampleGame();
const stored: RemoteMatch = {
  id: 'stored-1', mode: 'online', playerXId: 'u1', playerOId: 'u2', playerXName: 'Ana', playerOName: 'Beto',
  result: 'x_wins', totalMoves: sample.history.length, durationSeconds: 90, ratingChangeX: 8, ratingChangeO: -8,
  startedAt: '2026-09-01T00:00:00Z', endedAt: '2026-09-01T00:01:30Z', createdAt: '2026-09-01T00:01:30Z',
};

vi.mock('@/hooks/useCurrentUser', () => ({
  useCurrentUser: () => ({
    profile: { id: 'u1', username: 'Ana', rating: 1000 }, stats: null, globalRanking: [], recentMatches: [stored], isLoading: false,
  }),
}));
vi.mock('@/hooks/useMatchHistory', () => ({ useMatchHistory: () => ({ matches: [stored], loading: false, error: null }) }));
vi.mock('@/hooks/useReplays', () => ({ useReplays: () => ({ replays: [stored], loading: false, error: null }) }));
vi.mock('@/components/replay/ReplayThumbnail', () => ({ ReplayThumbnail: () => null }));

const COLORS = { blueColor: '#3B82F6', redColor: '#EF4444' };

/** Mirrors App: the hook, the navigation and the replay page. */
function Shell({ onScreen }: { onScreen: (s: ScreenName) => void }): React.ReactElement {
  const [screenName, setScreen] = useState<ScreenName>('game');
  const navigate = (s: ScreenName): void => { onScreen(entry.guardTarget(s)); setScreen(entry.guardTarget(s)); };
  const entry = useReplayEntry(screenName, (s) => navigate(s));
  return (
    <div>
      <button onClick={entry.openFinishedReplay}>open-finished</button>
      <button onClick={() => navigate('replay')}>open-bare</button>
      <div data-testid="screen">{screenName}</div>
      {screenName === 'replay' && <ViewReplay {...COLORS} replay={entry.replay} onBack={entry.closeReplay} />}
    </div>
  );
}

function finishGame(mode: 'local' | 'ai' | 'online', names: [string, string], reason: 'grid_victory' | 'resignation' = 'grid_victory'): void {
  useGameStore.setState({
    game: { ...sample, history: sample.history.map((m) => ({ ...m })) },
    playerX: names[0], playerO: names[1], mode, gameWinner: 'X', terminationReason: reason,
    timeControl: timed(300), timeX: 200, timeO: 250, isActive: true,
  });
}

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  getMatchMoves.mockReset();
  useReplayStore.getState().reset();
});
afterEach(cleanup);

describe('replay entry points', () => {
  it('Home opens the match of its row', () => {
    const onSelectReplay = vi.fn();
    render(<ViewDashboard navigate={vi.fn()} {...COLORS} onSelectReplay={onSelectReplay} />);
    fireEvent.click(screen.getAllByRole('button', { name: /View replay against/ })[0]);
    expect(onSelectReplay).toHaveBeenCalledWith(stored);
  });

  it('History opens the match of its row', () => {
    const onSelectReplay = vi.fn();
    const { container } = render(<ViewHistory navigate={vi.fn()} {...COLORS} onSelectReplay={onSelectReplay} />);
    const replayButtons = container.querySelectorAll('button.btn.sm.ghost');
    fireEvent.click(replayButtons[replayButtons.length - 1]);
    expect(onSelectReplay).toHaveBeenCalledWith(stored);
  });

  it('Saved Replays opens the match of its card, without navigating by itself', () => {
    const onSelectReplay = vi.fn();
    const navigate = vi.fn();
    render(<ViewReplays navigate={navigate} {...COLORS} onSelectReplay={onSelectReplay} />);
    fireEvent.click(screen.getByText('View Replay'));
    expect(onSelectReplay).toHaveBeenCalledWith(stored);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('a stored match is fetched by id and a failure shows a message with Back', async () => {
    getMatchMoves.mockRejectedValue(new Error('boom'));
    function Stored(): React.ReactElement {
      const [s, setS] = useState<ScreenName>('home');
      const e = useReplayEntry(s, (t) => setS(e.guardTarget(t)));
      return <>{s === 'replay' ? <ViewReplay {...COLORS} replay={e.replay} onBack={e.closeReplay} /> : <button onClick={() => e.openStoredReplay(stored)}>go</button>}</>;
    }
    render(<Stored />);
    fireEvent.click(screen.getByText('go'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong. Try again.');
    fireEvent.click(screen.getByText('Back'));
    expect(screen.getByText('go')).toBeInTheDocument();
  });

  it('a stored match with no moves says so instead of an empty board', async () => {
    getMatchMoves.mockResolvedValue([]);
    function Stored(): React.ReactElement {
      const [s, setS] = useState<ScreenName>('history');
      const e = useReplayEntry(s, (t) => setS(e.guardTarget(t)));
      return s === 'replay' ? <ViewReplay {...COLORS} replay={e.replay} onBack={e.closeReplay} /> : <button onClick={() => e.openStoredReplay(stored)}>go</button>;
    }
    render(<Stored />);
    fireEvent.click(screen.getByText('go'));
    expect(await screen.findByRole('status')).toHaveTextContent('no recorded moves');
    fireEvent.click(screen.getByText('Back'));
    expect(screen.getByText('go')).toBeInTheDocument();
  });

  it('the replay page without a match is redirected to the replays list', () => {
    const seen: ScreenName[] = [];
    render(<Shell onScreen={(s) => seen.push(s)} />);
    fireEvent.click(screen.getByText('open-bare'));
    expect(seen).toEqual(['replays']);
  });
});

describe('replay of the game that has just finished', () => {
  it.each([
    ['local', ['Ana', 'Beto'] as [string, string]],
    ['ai', ['Ana', 'Flat MC (Hard)'] as [string, string]],
    ['online', ['Ana', 'Beto'] as [string, string]],
  ] as const)('opens a %s game from memory with names, result, reason, time control and moves', (mode, names) => {
    finishGame(mode, names, 'resignation');
    render(<Shell onScreen={() => {}} />);
    fireEvent.click(screen.getByText('open-finished'));
    expect(getMatchMoves).not.toHaveBeenCalled();
    expect(screen.getByText(`${names[0]} vs ${names[1]}`)).toBeInTheDocument();
    expect(screen.getByTestId('replay-result')).toHaveTextContent(`${names[0]} (X) won`);
    expect(screen.getByText(/Resignation/)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`${sample.history.length} moves`))).toBeInTheDocument();
    expect(screen.getByText(/Time control 5\+0/)).toBeInTheDocument();
    expect(useReplayStore.getState().moves).toHaveLength(sample.history.length);
  });

  it('steps to the end and shows the final board of the game', () => {
    finishGame('local', ['Guest', 'Friend']);
    render(<Shell onScreen={() => {}} />);
    fireEvent.click(screen.getByText('open-finished'));
    fireEvent.click(screen.getByRole('button', { name: 'Go to end' }));
    expect(useReplayStore.getState().currentBoardState?.sb).toEqual(reconstructBoardState(sample.history, sample.history.length - 1).sb);
  });

  it('a rematch started after opening does not change the open replay', () => {
    finishGame('local', ['Ana', 'Beto']);
    render(<Shell onScreen={() => {}} />);
    fireEvent.click(screen.getByText('open-finished'));
    act(() => { useGameStore.getState().startLocalGame('Ana', 'Beto', timed(300)); });
    useGameStore.getState().makeMove(4, 4);
    expect(useGameStore.getState().game.history).toHaveLength(1);
    expect(useReplayStore.getState().moves).toHaveLength(sample.history.length);
    fireEvent.click(screen.getByRole('button', { name: 'Go to end' }));
    expect(useReplayStore.getState().currentBoardState?.history).toHaveLength(sample.history.length);
  });

  it('Back returns to the game screen, where the result is still available', () => {
    finishGame('ai', ['Ana', 'Bot']);
    const seen: ScreenName[] = [];
    render(<Shell onScreen={(s) => seen.push(s)} />);
    fireEvent.click(screen.getByText('open-finished'));
    fireEvent.click(screen.getByText('REPLAY').previousElementSibling as HTMLElement);
    expect(seen).toEqual(['replay', 'game']);
    expect(useGameStore.getState().gameWinner).toBe('X');
  });

  it('a finished game without moves shows the no-moves notice', () => {
    finishGame('local', ['Ana', 'Beto']);
    useGameStore.setState({ game: { ...sample, history: [] }, terminationReason: 'resignation' });
    render(<Shell onScreen={() => {}} />);
    fireEvent.click(screen.getByText('open-finished'));
    expect(screen.getByRole('status')).toHaveTextContent('no recorded moves');
  });
});
