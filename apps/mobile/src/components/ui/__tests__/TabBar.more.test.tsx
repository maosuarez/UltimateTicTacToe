// The bar has three actions; the third opens the other sections in a label above it.
import { fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const stand: Record<string, unknown> = {
    Text: (p: Record<string, unknown>) => createElement('Text', p),
    Modal: (p: { visible: boolean }) => (p.visible ? createElement('Modal', { testID: 'modal', ...p }) : null),
  };
  return new Proxy(actual, { get: (t, k) => (typeof k === 'string' && k in stand ? stand[k] : t[k as keyof typeof t]) });
});

import { TabBar } from '../TabBar';

const onNavigate = jest.fn();
const open = async (current: Parameters<typeof TabBar>[0]['current'] = 'home'): Promise<void> => {
  await render(<TabBar current={current} onNavigate={onNavigate} />);
  await fireEvent.press(screen.getByLabelText('More'));
};
beforeEach(() => onNavigate.mockReset());

describe('TabBar', () => {
  it('shows three actions and keeps the rest closed', async () => {
    await render(<TabBar current="home" onNavigate={onNavigate} />);
    expect(screen.getByTestId('tabbar-tabs').children).toHaveLength(3);
    expect(screen.queryByText('Friends')).toBeNull();
    expect(screen.getByLabelText('More').props.accessibilityState).toMatchObject({ expanded: false, selected: false });
  });

  it.each([['Friends', 'friends'], ['History', 'history'], ['Profile', 'profile']])('opens %s from More and closes the menu', async (label, target) => {
    await open();
    await fireEvent.press(screen.getByText(label));
    expect(onNavigate).toHaveBeenCalledWith(target);
    expect(screen.queryByText(label)).toBeNull();
  });

  it('closes with a tap outside and with Android Back, going nowhere', async () => {
    await open();
    await fireEvent.press(screen.getByTestId('more-backdrop'));
    expect(screen.queryByText('Friends')).toBeNull();
    await fireEvent.press(screen.getByLabelText('More'));
    await fireEvent(screen.getByTestId('modal'), 'requestClose');
    expect(screen.queryByText('Friends')).toBeNull();
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it('lights one tab at a time, also with the menu open', async () => {
    await open('ranking');
    expect(screen.getAllByTestId('tab-pill')).toHaveLength(1);
    expect(screen.getByLabelText('Ranking').props.accessibilityState).toMatchObject({ selected: true });
  });

  it('marks More, and the section inside it, when that section is on screen', async () => {
    await open('achievements');
    expect(screen.getAllByLabelText('More')[0].props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByLabelText('Profile').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByLabelText('Friends').props.accessibilityState).toMatchObject({ selected: false });
  });
});
