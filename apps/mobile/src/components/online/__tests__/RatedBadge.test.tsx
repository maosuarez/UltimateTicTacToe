import { act, fireEvent, render, screen } from '@testing-library/react-native';

// Same Text/TextInput stand-ins as the LoginScreen test (see there for why).
jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const Text = (p: Record<string, unknown>) => createElement('Text', p);
  const TextInput = (p: Record<string, unknown>) => createElement('TextInput', p);
  // ScrollView and Switch pull in the native renderer, which this environment cannot load.
  const ScrollView = (p: Record<string, unknown>) => createElement('View', p);
  const Switch = (p: Record<string, unknown>) => createElement('Switch', p);
  const KeyboardAvoidingView = (p: Record<string, unknown>) => createElement('View', p);
  const stand: Record<string, unknown> = { Text, TextInput, ScrollView, Switch, KeyboardAvoidingView };
  return new Proxy(actual, {
    get: (target, key) => (typeof key === 'string' && key in stand ? stand[key] : target[key as keyof typeof target]),
  });
});
jest.mock('../PublicRooms', () => ({ PublicRooms: () => null }));
jest.mock('../../../services/supabase.service', () => ({ supabaseService: {}, isSupabaseConfigured: () => false }));

import { useNetworkStore } from '../../../stores/network.store';
import { RatedBadge, RatedMismatch, RatedNotice } from '../RatedBadge';
import { OnlineMenu } from '../OnlineMenu';

const player = (playerId: string) => ({ playerId, name: playerId, side: null, ready: false, elo: 0, ping: 0, isHost: false });
const room = (patch: Record<string, unknown>) => act(() => useNetworkStore.setState({
  players: [player('a'), player('b')], myUserId: 'u1', opponentUserId: 'u2', ...patch,
}));
const text = (id: string) => screen.getByTestId(id).props.children;

beforeEach(() => useNetworkStore.getState().reset());

describe('Rated and Casual labels', () => {
  it.each([
    [true, 'Rated', 'Both ratings change.'],
    [false, 'Casual', 'Ratings stay the same. The match still counts in your history.'],
  ])('rated=%s shows %s in the badge and the lobby', async (rated, label, hint) => {
    await render(<><RatedBadge /><RatedNotice /></>);
    await room({ rated });
    expect(text('rated-badge')).toBe(label);
    expect(text('lobby-rated')).toBe(hint);
  });

  it.each([[{ myUserId: null }], [{ opponentUserId: null }]])('says the match is not rated when a player has no account (%j)', async (patch) => {
    await render(<><RatedBadge /><RatedNotice /></>);
    await room({ rated: true, ...patch });
    expect(text('rated-badge')).toBe('Casual');
    expect(text('lobby-rated')).toBe('This match will not be rated: a player has no account.');
  });

  it.each([
    ['a private room', false, { myIsGuest: true }],
    ['a public room', true, { myIsGuest: true }],
    ['a private room', false, { opponentIsGuest: true }],
    ['a public room', true, { opponentIsGuest: true }],
  ])('says %s (public: %s) with a guest is not rated, whatever the choice (%j)', async (_n, isPublic, patch) => {
    await render(<><RatedBadge /><RatedNotice /></>);
    await room({ rated: true, isPublic, ...patch });
    expect(text('rated-badge')).toBe('Casual');
    expect(text('lobby-rated')).toBe('This match will not be rated: a player has no account.');
  });

  it('warns only after a difference was found', async () => {
    await render(<RatedMismatch />);
    expect(screen.queryByTestId('rated-mismatch')).toBeNull();
    await room({ ratedMismatch: true });
    expect(screen.getByTestId('rated-mismatch')).toBeTruthy();
  });
});

describe('OnlineMenu rated choice', () => {
  const create = async (onCreate: jest.Mock) => {
    await render(<OnlineMenu defaultName="Gus" onCreate={onCreate} onJoin={jest.fn()} onBack={jest.fn()} />);
  };

  it('creates a casual private room by default', async () => {
    const onCreate = jest.fn();
    await create(onCreate);
    expect(screen.getByText('Casual: ratings stay the same.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Create room'));
    expect(onCreate).toHaveBeenCalledWith('Gus', false, expect.anything(), false);
  });

  it('creates a rated private room when switched on', async () => {
    const onCreate = jest.fn();
    await create(onCreate);
    await fireEvent(screen.getByLabelText('Rated match'), 'valueChange', true);
    await fireEvent.press(screen.getByText('Create room'));
    expect(onCreate).toHaveBeenCalledWith('Gus', false, expect.anything(), true);
  });

  it('offers no choice for a public room', async () => {
    await create(jest.fn());
    await fireEvent(screen.getByLabelText('Public room'), 'valueChange', true);
    expect(screen.getByText('Public rooms are always rated.')).toBeTruthy();
    expect(screen.queryByLabelText('Rated match')).toBeNull();
  });
});
