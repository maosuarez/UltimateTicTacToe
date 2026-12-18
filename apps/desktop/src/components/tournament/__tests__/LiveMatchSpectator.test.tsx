// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { initGame } from '@ultimate-tricki/game-core';
import type { OnlineTournamentMatch, OnlineTournamentParticipant } from '@ultimate-tricki/types';
import type { useLiveMatchSpectator as UseSpectator } from '@/hooks/useLiveMatchSpectator';

const followMock = vi.fn();
const setStep = vi.fn();
type SpectatorView = ReturnType<typeof UseSpectator>;
const liveView = (): SpectatorView => ({
  board: initGame(),
  moveCount: 3,
  xName: 'Alpha',
  xAuthor: 'Ada',
  oName: 'Beta',
  oAuthor: 'Bob',
  status: 'running',
  resultLine: null,
  replay: null,
  pairings: [
    { key: 'p1:p2:0', xName: 'Alpha', oName: 'Beta', game: 1, status: 'running' },
    { key: 'p3:p4:1', xName: 'Gamma', oName: 'Delta', game: 2, status: 'finished' },
  ],
  followedKey: 'p1:p2:0',
  follow: followMock,
});
let view = liveView();
let mocked = true;
vi.mock('@/hooks/useLiveMatchSpectator', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useLiveMatchSpectator')>();
  return { ...actual, useLiveMatchSpectator: () => (mocked ? view : actual.useLiveMatchSpectator()) };
});

import { LiveMatchSpectator } from '../LiveMatchSpectator';
import { latestRecordedGame, useLiveMatchSpectator } from '@/hooks/useLiveMatchSpectator';
import { useOnlineTournamentStore } from '@/stores/tournamentStore';

beforeEach(() => {
  view = liveView();
  mocked = true;
});
afterEach(() => {
  cleanup();
  followMock.mockReset();
  setStep.mockReset();
});

describe('LiveMatchSpectator', () => {
  it('renders the followed game, players and status', () => {
    render(<LiveMatchSpectator blueColor="#3b82f6" redColor="#ef4444" />);
    expect(screen.getByTestId('live-match-spectator')).toBeTruthy();
    expect(screen.getByText(/Alpha \(Ada\)/)).toBeTruthy();
    expect(screen.getByText(/Beta \(Bob\)/)).toBeTruthy();
    expect(screen.getByTestId('spectator-status')).toHaveTextContent('Move 3');
    expect(screen.queryByText('Replay')).toBeNull();
  });

  it('lists other live games with their game number and marks the followed one', () => {
    render(<LiveMatchSpectator blueColor="#3b82f6" redColor="#ef4444" />);
    expect(screen.getByRole('button', { name: /Gamma vs Delta game 2/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Alpha vs Beta game 1/ })).toHaveClass('watching');
  });

  it('switching the followed game calls follow with its key', () => {
    render(<LiveMatchSpectator blueColor="#3b82f6" redColor="#ef4444" />);
    fireEvent.click(screen.getByRole('button', { name: /Gamma vs Delta/ }));
    expect(followMock).toHaveBeenCalledWith('p3:p4:1');
  });

  it('labels the fallback as a replay and steps through it move by move', () => {
    view = { ...liveView(), status: 'replay', resultLine: 'Alpha wins', replay: { step: 5, total: 5, setStep }, pairings: [], followedKey: null };
    render(<LiveMatchSpectator blueColor="#3b82f6" redColor="#ef4444" />);
    expect(screen.getByText('Replay')).toBeTruthy();
    expect(screen.getByTestId('spectator-status')).toHaveTextContent('Replay - move 5 / 5 - Alpha wins');
    expect(screen.getByRole('button', { name: 'Next move' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Previous move' }));
    expect(setStep).toHaveBeenCalledWith(4);
    fireEvent.click(screen.getByRole('button', { name: 'First move' }));
    expect(setStep).toHaveBeenCalledWith(0);
  });
});

describe('useLiveMatchSpectator replay fallback', () => {
  const entry = (id: string, name: string): OnlineTournamentParticipant => ({
    participantId: id, tournamentId: 't', userId: `u-${id}`, modelHash: id, modelName: name,
    signedBy: { user_id: `u-${id}`, display_name: `${name}-author` }, wins: 0, losses: 0, draws: 0, registeredAt: '',
  });
  const game = (matchId: string, createdAt: string, moveLog: { sb: number; cell: number }[]): OnlineTournamentMatch => ({
    seed: null, budgetVersion: null, movesHash: null, verificationStatus: 'unverified', verifiedBy: null, verifiedAt: null, matchId, tournamentId: 't', playerXId: 'a', playerOId: 'b', gameIndex: 0, winner: 'X', moveCount: moveLog.length,
    moveLog, reportedBy: 'u-a', createdAt,
  });
  const log = [{ sb: 4, cell: 4 }, { sb: 4, cell: 0 }, { sb: 0, cell: 4 }];

  beforeEach(() => {
    mocked = false;
    useOnlineTournamentStore.setState({
      live: {}, followedKey: null, participants: [entry('a', 'Alpha'), entry('b', 'Beta')],
      matches: [game('old', '2026-09-22T10:00:00Z', [{ sb: 0, cell: 0 }]), game('new', '2026-09-22T10:05:00Z', log)],
    });
  });

  it('picks the most recently reported game', () => {
    expect(latestRecordedGame(useOnlineTournamentStore.getState().matches)?.matchId).toBe('new');
    expect(latestRecordedGame([])).toBeNull();
  });

  it('shows the final position of the latest recorded game, reachable move by move', () => {
    const { result } = renderHook(() => useLiveMatchSpectator());
    expect(result.current).toMatchObject({ status: 'replay', moveCount: 3, xName: 'Alpha', oName: 'Beta', resultLine: 'Alpha wins' });
    expect(result.current.board.sb[0].cells[4]).toBe('X');

    act(() => result.current.replay?.setStep(1));
    expect(result.current.moveCount).toBe(1);
    expect(result.current.board.sb[4].cells[4]).toBe('X');
    expect(result.current.board.sb[4].cells[0]).toBeNull();
    act(() => result.current.replay?.setStep(99));
    expect(result.current.replay?.step).toBe(3);
  });

  it('prefers live bus events when there are any', () => {
    useOnlineTournamentStore.setState({
      live: { 'a:b:1': { key: 'a:b:1', playerXId: 'a', playerOId: 'b', gameIndex: 1, moves: [], status: 'running', winner: null, updatedAt: 1 } },
      followedKey: 'a:b:1',
    });
    const { result } = renderHook(() => useLiveMatchSpectator());
    expect(result.current).toMatchObject({ status: 'running', replay: null, moveCount: 0 });
  });

  it('shows nothing without live events or recorded games', () => {
    useOnlineTournamentStore.setState({ matches: [] });
    const { result } = renderHook(() => useLiveMatchSpectator());
    expect(result.current).toMatchObject({ status: 'none', replay: null });
  });
});
