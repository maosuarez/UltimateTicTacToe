import { render, screen } from '@testing-library/react-native';

// ScrollView and KeyboardAvoidingView pull in the native renderer, which this
// environment cannot load; host stand-ins keep their props inspectable.
jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const stand: Record<string, unknown> = {
    Text: (p: Record<string, unknown>) => createElement('Text', p),
    ScrollView: (p: Record<string, unknown>) => createElement('ScrollView', { testID: 'scroll', ...p }),
    KeyboardAvoidingView: (p: Record<string, unknown>) => createElement('KeyboardAvoidingView', { testID: 'avoid', ...p }),
  };
  return new Proxy(actual, {
    get: (target, key) => (typeof key === 'string' && key in stand ? stand[key] : target[key as keyof typeof target]),
  });
});

import { Text } from 'react-native';
import { FormScreen } from '../FormScreen';

describe('FormScreen', () => {
  it('scrolls its children, keeps taps working with the keyboard open and avoids the keyboard', async () => {
    await render(<FormScreen><Text>field</Text></FormScreen>);
    expect(screen.getByText('field')).toBeTruthy();
    const scroll = screen.getByTestId('scroll');
    expect(scroll.props.keyboardShouldPersistTaps).toBe('handled');
    expect(scroll.props.keyboardDismissMode).toBe('on-drag');
    const avoid = screen.getByTestId('avoid');
    expect(avoid.props.behavior).toBe('padding');
  });

  it('adds no safe-area padding of its own (App applies the insets once)', async () => {
    await render(<FormScreen contentStyle={{ gap: 8 }}><Text>x</Text></FormScreen>);
    const scroll = screen.getByTestId('scroll');
    const flat = Object.assign({}, ...[].concat(scroll.props.contentContainerStyle));
    expect(flat).toEqual({ flexGrow: 1, gap: 8 });
  });
});
