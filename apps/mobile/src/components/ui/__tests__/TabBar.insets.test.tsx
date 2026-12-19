import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
// Text's native component cannot load in this environment: a host stand-in is enough here.
jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const Text = (p: Record<string, unknown>) => createElement('Text', p);
  return new Proxy(actual, { get: (target, key) => (key === 'Text' ? Text : target[key as keyof typeof target]) });
});

import { TabBar } from '../TabBar';
import { MAX_CONTENT } from '../../../theme/layout';

const metrics = { frame: { x: 0, y: 0, width: 360, height: 640 }, insets: { top: 24, bottom: 34, left: 0, right: 0 } };

describe('TabBar insets', () => {
  it('adds the bottom inset once on top of its own padding, and nothing else', async () => {
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <TabBar current="home" onNavigate={jest.fn()} />
      </SafeAreaProvider>,
    );
    const bar = screen.getByTestId('tabbar');
    const style = StyleSheet.flatten(bar?.props.style);
    expect(style.paddingBottom).toBe(6 + 34);
    expect(style.paddingTop).toBeUndefined();
  });
});

describe('TabBar width', () => {
  it('spans the screen with its background but keeps the tabs in the content column', async () => {
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <TabBar current="home" onNavigate={jest.fn()} />
      </SafeAreaProvider>,
    );
    const bar = StyleSheet.flatten(screen.getByTestId('tabbar').props.style);
    const row = StyleSheet.flatten(screen.getByTestId('tabbar-tabs').props.style);
    expect(bar.maxWidth).toBeUndefined();
    expect(row).toMatchObject({ maxWidth: MAX_CONTENT, alignSelf: 'center', width: '100%' });
  });
});
