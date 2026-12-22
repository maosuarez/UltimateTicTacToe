// One way into an online match at a time; the choices made in one are kept in the others.
import { act, fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const host = (name: string) => (p: Record<string, unknown>) => createElement(name, p);
  const stand: Record<string, unknown> = { Text: host('Text'), TextInput: host('TextInput'), ScrollView: host('View'), KeyboardAvoidingView: host('View'), Switch: host('Switch'), ActivityIndicator: host('View') };
  return new Proxy(actual, { get: (t, k) => (typeof k === 'string' && k in stand ? stand[k] : t[k as keyof typeof t]) });
});
jest.mock('../../../services/supabase.service', () => ({
  supabaseService: { rooms: { listWaiting: async () => [{ id: '1', code: 'ABC-123', hostName: 'Zed', hostElo: 0, timeControl: 'blitz' }], subscribeToWaiting: () => () => undefined } },
  isSupabaseConfigured: () => true,
}));

import { OnlineMenu } from '../OnlineMenu';

const onCreate = jest.fn();
const onJoin = jest.fn();
beforeEach(async () => {
  jest.clearAllMocks();
  await render(<OnlineMenu defaultName="Gus" onCreate={onCreate} onJoin={onJoin} onBack={jest.fn()} />);
});

describe('OnlineMenu', () => {
  it('creates a room with the chosen settings', async () => {
    await fireEvent.press(screen.getByText('Rapid 10 min'));
    await fireEvent.press(screen.getByLabelText('Public room'));
    await fireEvent.press(screen.getByText('Create room'));
    expect(onCreate).toHaveBeenCalledWith('Gus', true, expect.objectContaining({ key: 'rapid' }), false);
  });

  it('joins with a code, only once there is one', async () => {
    await fireEvent.press(screen.getByRole('tab', { name: 'Join' }));
    expect(screen.queryByText('Create room')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Join' }));
    expect(onJoin).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Room code'), 'abc-9');
    await fireEvent.press(screen.getByRole('button', { name: 'Join' }));
    expect(onJoin).toHaveBeenCalledWith('ABC-9', 'Gus');
  });

  it('joins a public room with the name already typed', async () => {
    await fireEvent.changeText(screen.getByLabelText('Your name'), 'Ana');
    await fireEvent.press(screen.getByRole('tab', { name: 'Rooms' }));
    await act(async () => {});
    await fireEvent.press(screen.getByLabelText('Join room ABC-123'));
    expect(onJoin).toHaveBeenCalledWith('ABC-123', 'Ana');
  });
});
