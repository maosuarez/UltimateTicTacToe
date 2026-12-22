// @testing-library/react-native v14: render/fireEvent are async.
import { render, fireEvent, screen } from '@testing-library/react-native';

const mockState = {
  pending: null as 'google' | 'github' | null,
  error: null as 'cancelled' | 'already_linked' | 'invalid_callback' | 'failed' | null,
  signIn: jest.fn(),
};
jest.mock('../../hooks/useOAuth', () => ({ useOAuth: () => mockState }));
jest.mock('../../services/supabase.service', () => ({ isPasswordResetAvailable: () => true, supabaseService: {} }));

// RN 0.88's Text/TextInput native components can't load under the current
// jest-expo preset (react-native/react-private-interface is unmapped), so they
// are swapped for plain host components; everything else is the real module.
jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const Text = (p: Record<string, unknown>) => createElement('Text', p);
  const TextInput = (p: Record<string, unknown>) => createElement('TextInput', p);
  // FormScreen's ScrollView and KeyboardAvoidingView need it too.
  const View = (p: Record<string, unknown>) => createElement('View', p);
  const stand: Record<string, unknown> = { Text, TextInput, ScrollView: View, KeyboardAvoidingView: View };
  return new Proxy(actual, {
    get: (target, key) => (typeof key === 'string' && key in stand ? stand[key] : target[key as keyof typeof target]),
  });
});

import { LoginScreen } from '../LoginScreen';

const props = { onSignIn: jest.fn(), onSignUp: jest.fn(), onGuest: jest.fn() };

beforeEach(() => {
  jest.clearAllMocks();
  mockState.pending = null;
  mockState.error = null;
});

describe('LoginScreen OAuth', () => {
  it('shows both providers and starts sign-in', async () => {
    await render(<LoginScreen {...props} />);

    await fireEvent.press(screen.getByLabelText('Continue with Google'));
    await fireEvent.press(screen.getByLabelText('Continue with GitHub'));

    expect(mockState.signIn).toHaveBeenNthCalledWith(1, 'google');
    expect(mockState.signIn).toHaveBeenNthCalledWith(2, 'github');
  });

  it.each(['Sign In', 'Sign Up'])('shows the logo of each provider on %s', async (tab) => {
    await render(<LoginScreen {...props} />);
    await fireEvent.press(screen.getByRole('tab', { name: tab }));
    for (const id of ['logo-google', 'logo-github']) expect(screen.getByTestId(id, { includeHiddenElements: true })).toBeTruthy();
  });

  it('shows a recoverable error after cancelling', async () => {
    mockState.error = 'cancelled';
    await render(<LoginScreen {...props} />);

    expect(screen.getByText('Sign-in was cancelled.')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Continue with Google'));
    expect(mockState.signIn).toHaveBeenCalledWith('google');
  });

  it('disables providers while a session is open', async () => {
    mockState.pending = 'google';
    await render(<LoginScreen {...props} />);

    await fireEvent.press(screen.getByLabelText('Continue with GitHub'));
    expect(mockState.signIn).not.toHaveBeenCalled();
  });
});
