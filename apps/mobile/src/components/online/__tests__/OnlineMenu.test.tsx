// A room of one's own, or somebody else's: with its code or from the public list.
import { act, fireEvent, render, screen, userEvent } from '@testing-library/react-native';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const host = (name: string) => (p: Record<string, unknown>) => createElement(name, p);
  const stand: Record<string, unknown> = { Text: host('Text'), TextInput: host('TextInput'), ScrollView: host('View'), KeyboardAvoidingView: host('View'), Switch: host('Switch'), ActivityIndicator: host('View') };
  return new Proxy(actual, { get: (t, k) => (typeof k === 'string' && k in stand ? stand[k] : t[k as keyof typeof t]) });
});
jest.mock('../../../services/supabase.service', () => ({
  supabaseService: { rooms: { listWaiting: async () => [{ id: '1', code: 'XYZ-789', hostName: 'Zed', hostElo: 0, timeControl: 'blitz' }], subscribeToWaiting: () => () => undefined } },
  isSupabaseConfigured: () => true,
}));

import { TIME_PRESETS } from '@ultimate-tricki/game-core';
import { OnlineMenu } from '../OnlineMenu';

const onCreate = jest.fn();
const onJoin = jest.fn();
const customTime = { unlimited: false, baseSeconds: 480, incrementSeconds: 3 };
beforeEach(async () => {
  jest.clearAllMocks();
  await render(<OnlineMenu onCreate={onCreate} onJoin={onJoin} onBack={jest.fn()} />);
});

describe('OnlineMenu', () => {
  it('creates a room with the chosen settings, with the same times as web and desktop', async () => {
    await fireEvent.press(screen.getByLabelText('Rapid. 10+5'));
    await fireEvent.press(screen.getByText('Public'));
    await fireEvent.press(screen.getByText('Create room'));
    expect(onCreate).toHaveBeenCalledWith(true, TIME_PRESETS.rapid, false);
  });

  it('creates a room with a time of its own', async () => {
    expect(screen.queryByLabelText('More minutes')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Custom. 7+4'));
    await fireEvent.press(screen.getByLabelText('More minutes'));
    await fireEvent.press(screen.getByLabelText('Fewer seconds per move'));
    await fireEvent.press(screen.getByText('Create room'));
    expect(onCreate).toHaveBeenCalledWith(false, customTime, false);
  });

  it('keeps counting while a button is held, up to the limit', async () => {
    jest.useFakeTimers();
    await fireEvent.press(screen.getByLabelText('Custom. 7+4'));
    await userEvent.setup({ advanceTimers: jest.advanceTimersByTime }).longPress(screen.getByLabelText('Fewer minutes'), { duration: 3000 });
    jest.useRealTimers();
    expect(screen.getByLabelText('Minutes each: 1')).toBeTruthy();
    expect(screen.getByLabelText('Fewer minutes').props.accessibilityState.disabled).toBe(true);
  });

  it('joins with a code, only once it is whole, and writes the hyphen itself', async () => {
    await fireEvent.press(screen.getByRole('tab', { name: 'Join' }));
    await act(async () => {});
    expect(screen.queryByText('Create room')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Room code'), 'abc2');
    await fireEvent.press(screen.getByRole('button', { name: 'Join' }));
    expect(onJoin).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Room code'), 'abc234');
    await fireEvent.press(screen.getByRole('button', { name: 'Join' }));
    expect(onJoin).toHaveBeenCalledWith('ABC-234');
  });

  it('takes a pasted code with its hyphen, and nothing longer', async () => {
    await fireEvent.press(screen.getByRole('tab', { name: 'Join' }));
    await act(async () => {});
    await fireEvent.changeText(screen.getByLabelText('Room code'), ' ABC-234 99');
    expect(screen.getByLabelText('Room code').props.value).toBe('ABC234');
  });

  it('lists the public rooms under the code, with no name to type on the way', async () => {
    expect(screen.queryByLabelText('Your name')).toBeNull();
    await fireEvent.press(screen.getByRole('tab', { name: 'Join' }));
    await act(async () => {});
    expect(screen.getByLabelText('Room code')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Join room XYZ-789'));
    expect(onJoin).toHaveBeenCalledWith('XYZ-789');
  });
});
