// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NO_CHALLENGES, timed, type IncomingChallenge as Challenge } from '@ultimate-tricki/game-core';
import type { UserProfile } from '@/types/user.types';

const api = vi.hoisted(() => ({ send: vi.fn(), answer: vi.fn(), cancel: vi.fn(), pending: vi.fn(), follow: vi.fn() }));
vi.mock('@/services/supabase.service', () => ({ supabaseService: { challenges: api }, isSupabaseConfigured: () => true }));

import '@/services/i18n';
import { useChallengeRoom } from '@/hooks/useChallengeRoom';
import { useChallengeStore } from '@/stores/challenge.store';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { ChallengeDialog } from '../ChallengeDialog';
import { ChallengeWaiting } from '../ChallengeWaiting';
import { IncomingChallenge } from '../IncomingChallenge';

const bea = { id: 'bea', name: 'Bea', avatarUrl: null };
const incoming: Challenge = { id: 'x', from: bea, rating: 1249, baseSeconds: 300, secondsLeft: 60 };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  api.send.mockResolvedValue('c1');
  api.cancel.mockResolvedValue(undefined);
  api.answer.mockResolvedValue('XYZ-789');
  useChallengeStore.setState(NO_CHALLENGES);
  useNetworkStore.getState().reset();
  useGameStore.getState().resetGame();
});
afterEach(() => { cleanup(); act(() => useChallengeStore.getState().withdraw()); vi.restoreAllMocks(); });

it('challenges a friend to the chosen time', () => {
  const onChallenge = vi.fn();
  render(<ChallengeDialog friend={{ id: 'bea', username: 'Bea', avatarUrl: null, rating: 1249 } as UserProfile} onClose={vi.fn()} onChallenge={onChallenge} />);
  expect(screen.getByRole('radio', { name: /5 min/ })).toBeChecked();
  fireEvent.click(screen.getByRole('radio', { name: /10 min/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Challenge' }));
  expect(useChallengeStore.getState().outgoing).toMatchObject({ friend: bea, baseSeconds: 600, phase: 'opening' });
  expect(onChallenge).toHaveBeenCalledTimes(1);
});

describe('the room of a challenge', () => {
  const rooms = {
    createRoom: vi.fn(() => { useNetworkStore.setState({ roomCode: 'ABC-234', isHost: true, status: 'connecting' }); return 'ABC-234'; }),
    joinRoom: vi.fn(),
    leaveRoom: vi.fn(),
  };

  it('is private and rated, and its code is sent only once connected', async () => {
    renderHook(() => useChallengeRoom('nova', rooms));
    act(() => useChallengeStore.getState().challenge(bea, 300));
    expect(rooms.createRoom.mock.calls).toEqual([['nova', false, 0, timed(300), true]]);
    expect(api.send).not.toHaveBeenCalled();
    await act(async () => useNetworkStore.setState({ status: 'connected' }));
    expect(api.send.mock.calls).toEqual([['bea', 'ABC-234', 300]]);
    render(<ChallengeWaiting onLeave={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'Waiting for Bea' })).toBeInTheDocument();
    act(() => useNetworkStore.setState({ phase: 'playing' }));
    expect(useChallengeStore.getState().outgoing).toBeNull();
  });

  it('is joined after accepting', async () => {
    useChallengeStore.setState({ incoming });
    renderHook(() => useChallengeRoom('nova', rooms));
    const onAccepted = vi.fn();
    render(<IncomingChallenge inMatch={false} onAccepted={onAccepted} />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Accept' })); });
    expect(rooms.joinRoom.mock.calls).toEqual([['XYZ-789', 'nova']]);
    expect(onAccepted).toHaveBeenCalledTimes(1);
    expect(useNetworkStore.getState().autoStart).toBe(true);
  });
});

describe('a challenge for me', () => {
  beforeEach(() => useChallengeStore.setState({ incoming }));
  const card = (inMatch = false) => render(<IncomingChallenge inMatch={inMatch} onAccepted={vi.fn()} />);

  it('is declined with "Not now"', async () => {
    card();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Not now' })); });
    expect(api.answer).toHaveBeenCalledWith('x', false);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('is not shown over a match or inside another room, but it is after the match ended', () => {
    const view = card(true);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    view.unmount();
    useNetworkStore.setState({ roomCode: 'ABC-234' });
    card();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    act(() => { useNetworkStore.setState({ phase: 'playing' }); useGameStore.setState({ gameWinner: 'X' }); });
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });
});
