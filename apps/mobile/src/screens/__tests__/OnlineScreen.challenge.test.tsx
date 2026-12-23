// A challenge between friends: from asking or accepting to the match, with no lobby.
import { act, fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const host = (name: string) => (p: Record<string, unknown>) => createElement(name, p);
  const stand: Record<string, unknown> = { Text: host('Text'), ScrollView: host('View'), KeyboardAvoidingView: host('View') };
  return new Proxy(actual, { get: (t, k) => (typeof k === 'string' && k in stand ? stand[k] : t[k as keyof typeof t]) });
});
const mockChallenges = { send: jest.fn(), answer: jest.fn(), cancel: jest.fn(), pending: jest.fn(), follow: jest.fn() };
jest.mock('../../services/supabase.service', () => ({
  supabaseService: {
    challenges: { send: (...a: unknown[]) => mockChallenges.send(...a), answer: (...a: unknown[]) => mockChallenges.answer(...a), cancel: (...a: unknown[]) => mockChallenges.cancel(...a) },
    profile: { getProfile: async () => ({ username: 'nova', rating: 1300 }) },
  },
  isSupabaseConfigured: () => true,
}));
const mockCreate = jest.fn();
const mockJoin = jest.fn();
jest.mock('../../hooks/useOnlineGame', () => {
  const store = () => jest.requireActual('../../stores/network.store').useNetworkStore;
  return {
    useOnlineGame: () => ({
      createRoom: (...a: unknown[]) => { mockCreate(...a); store().setState({ roomCode: 'ABC-234', isHost: true, status: 'connecting' }); },
      joinRoom: (...a: unknown[]) => { mockJoin(...a); store().setState({ roomCode: a[0], isHost: false, status: 'connected' }); },
      cleanupRoom: jest.fn(),
      reset: () => store().getState().reset(),
    }),
  };
});
jest.mock('../../hooks/useOnlineResultSave', () => ({ useOnlineResultSave: () => 'idle' }));
jest.mock('../../hooks/useOnlineRatingResult', () => ({ useOnlineRatingResult: () => null }));

import { timed, type IncomingChallenge as Challenge } from '@ultimate-tricki/game-core';
import { IncomingChallenge } from '../../components/challenge/IncomingChallenge';
import { OnlineScreen } from '../OnlineScreen';
import { useChallengeStore } from '../../stores/challenge.store';
import { useNetworkStore } from '../../stores/network.store';
import { useUserStore } from '../../stores/userStore';

const bea = { id: 'bea', name: 'Bea', avatarUrl: null };
const incoming: Challenge = { id: 'x', from: bea, rating: 1249, baseSeconds: 300, secondsLeft: 60 };
const onNavigate = jest.fn();
const open = async (): Promise<void> => { await render(<OnlineScreen onNavigate={onNavigate} />); await act(async () => {}); };

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockChallenges.send.mockResolvedValue('c1');
  mockChallenges.cancel.mockResolvedValue(undefined);
  mockChallenges.answer.mockResolvedValue('XYZ-789');
  useNetworkStore.getState().reset();
  useChallengeStore.setState({ outgoing: null, incoming: null, joining: null, accepting: false, acceptError: null });
  useUserStore.setState({ session: { userId: 'u1', email: 'a@x.com', accessToken: 'a', refreshToken: 'r', expiresAt: 1, isAnonymous: false }, isGuest: false, guestName: null });
});
afterEach(async () => { await act(async () => { useChallengeStore.getState().withdraw(); }); });

describe('my challenge', () => {
  beforeEach(() => { useChallengeStore.getState().challenge(bea, 300); });

  it('opens a private rated room and sends its code only once connected', async () => {
    await open();
    expect(mockCreate.mock.calls).toEqual([['nova', false, 0, timed(300), true]]);
    expect(useNetworkStore.getState().autoStart).toBe(true);
    expect(mockChallenges.send).not.toHaveBeenCalled();
    await act(async () => { useNetworkStore.setState({ status: 'connected' }); });
    expect(mockChallenges.send.mock.calls).toEqual([['bea', 'ABC-234', 300]]);
    expect(screen.getByText('Waiting for Bea')).toBeTruthy();
    expect(screen.getByText('Blitz · 5 min · rated')).toBeTruthy();
  });

  it('cancelling takes it back and returns to the friends', async () => {
    await open();
    await act(async () => { useNetworkStore.setState({ status: 'connected' }); });
    await act(async () => { fireEvent.press(screen.getByText('Cancel')); });
    expect(mockChallenges.cancel).toHaveBeenCalledWith('c1');
    expect(onNavigate).toHaveBeenCalledWith('friends');
    expect(useNetworkStore.getState().roomCode).toBeNull();
  });

  it('says when the friend cannot play', async () => {
    await open();
    await act(async () => { useNetworkStore.setState({ status: 'connected' }); });
    await act(async () => { const { outgoing } = useChallengeStore.getState(); useChallengeStore.setState({ outgoing: outgoing && { ...outgoing, phase: 'declined' } }); });
    expect(screen.getByText("Bea can't play right now")).toBeTruthy();
    expect(screen.queryByText('Cancel')).toBeNull();
  });
});

describe('a challenge for me', () => {
  const onAccepted = jest.fn();
  const card = (inMatch = false) => render(<IncomingChallenge inMatch={inMatch} onAccepted={onAccepted} />);
  beforeEach(() => { useChallengeStore.setState({ incoming }); });

  it('accepting enters the room of the friend, with no lobby', async () => {
    await card();
    expect(screen.getByText('Bea challenges you')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByText('Accept')); });
    expect(onAccepted).toHaveBeenCalledTimes(1);
    await open();
    expect(mockJoin.mock.calls).toEqual([['XYZ-789', 'nova']]);
    expect(useNetworkStore.getState().autoStart).toBe(true);
    expect(screen.getByText('Entering the match…')).toBeTruthy();
  });

  it('declining answers and hides the card', async () => {
    await card();
    await act(async () => { fireEvent.press(screen.getByText('Not now')); });
    expect(mockChallenges.answer).toHaveBeenCalledWith('x', false);
    expect(screen.queryByText('Bea challenges you')).toBeNull();
    expect(onAccepted).not.toHaveBeenCalled();
  });

  it('says when it is too late, with nothing left to accept', async () => {
    mockChallenges.answer.mockRejectedValue(new Error('CHALLENGE_GONE'));
    await card();
    await act(async () => { fireEvent.press(screen.getByText('Accept')); });
    expect(screen.getByText('This challenge is no longer available.')).toBeTruthy();
    expect(screen.queryByText('Accept')).toBeNull();
    expect(onAccepted).not.toHaveBeenCalled();
  });

  it('never covers a match or another room', async () => {
    const view = await card(true);
    expect(screen.queryByText('Bea challenges you')).toBeNull();
    await act(async () => { useNetworkStore.setState({ roomCode: 'ABC-234' }); });
    await view.rerender(<IncomingChallenge inMatch={false} onAccepted={onAccepted} />);
    expect(screen.queryByText('Bea challenges you')).toBeNull();
  });
});
