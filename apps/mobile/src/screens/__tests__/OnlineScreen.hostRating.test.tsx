import { render, act } from '@testing-library/react-native';
import { timed } from '@ultimate-tricki/game-core';

// Same Text/TextInput stand-ins as the LoginScreen test (see there for why).
jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const Text = (p: Record<string, unknown>) => createElement('Text', p);
  const TextInput = (p: Record<string, unknown>) => createElement('TextInput', p);
  return new Proxy(actual, {
    get: (target, key) => (key === 'Text' ? Text : key === 'TextInput' ? TextInput : target[key as keyof typeof target]),
  });
});

// The screen only wires the menu to useOnlineGame; the menu itself is a stand-in.
type MenuProps = { onCreate: (name: string, isPublic: boolean, tc: { timeControl: unknown }, rated: boolean) => void };
let mockMenu: MenuProps | null = null;
jest.mock('../../components/online/OnlineMenu', () => ({ OnlineMenu: (p: MenuProps) => { mockMenu = p; return null; } }));
jest.mock('../../components/online/RoomLobby', () => ({ RoomLobby: () => null }));
jest.mock('../../components/online/OnlineGameView', () => ({ OnlineGameView: () => null }));
jest.mock('../../components/online/OnlineResultView', () => ({ OnlineResultView: () => null }));

jest.mock('../../services/supabase.service', () => ({ supabaseService: {}, isSupabaseConfigured: () => false }));

const mockCreateRoom = jest.fn(() => 'ABC-123');
jest.mock('../../hooks/useOnlineGame', () => ({
  useOnlineGame: () => ({ createRoom: mockCreateRoom, joinRoom: jest.fn(), cleanupRoom: jest.fn(), reset: jest.fn() }),
}));
jest.mock('../../hooks/useOnlineResultSave', () => ({ useOnlineResultSave: () => 'idle' }));
jest.mock('../../hooks/useOnlineRatingResult', () => ({ useOnlineRatingResult: () => null }));
const mockReadMyRating = jest.fn();
jest.mock('../../hooks/readMyRating', () => ({ readMyRating: () => mockReadMyRating() }));

import { OnlineScreen } from '../OnlineScreen';

beforeEach(() => {
  jest.clearAllMocks();
  mockMenu = null;
});

const create = async (isPublic: boolean, rated = false) => {
  await render(<OnlineScreen onNavigate={jest.fn()} />);
  await act(async () => mockMenu?.onCreate('Gus', isPublic, { timeControl: timed(300) }, rated));
};

describe('OnlineScreen room creation', () => {
  it.each([true, false])('creates the room (public: %s) with the host rating read from the profile', async (isPublic) => {
    mockReadMyRating.mockResolvedValue(1234);
    await create(isPublic);
    expect(mockCreateRoom).toHaveBeenCalledWith('Gus', isPublic, 1234, timed(300), false);
  });

  it('creates it with 0 when there is no rating to send', async () => {
    mockReadMyRating.mockResolvedValue(null);
    await create(true);
    expect(mockCreateRoom).toHaveBeenCalledWith('Gus', true, 0, timed(300), false);
  });

  it('passes the rated choice of a private room', async () => {
    mockReadMyRating.mockResolvedValue(1000);
    await create(false, true);
    expect(mockCreateRoom).toHaveBeenCalledWith('Gus', false, 1000, timed(300), true);
  });
});
