// @testing-library/react-native v14: render/fireEvent are async.
import { render, fireEvent, screen, act } from '@testing-library/react-native';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const host = (name: string) => (p: Record<string, unknown>) => createElement(name, p);
  const stand: Record<string, unknown> = { Text: host('Text'), TextInput: host('TextInput'), ScrollView: host('View'), KeyboardAvoidingView: host('View') };
  return new Proxy(actual, { get: (t, k) => (typeof k === 'string' && k in stand ? stand[k] : t[k as keyof typeof t]) });
});
jest.mock('../../hooks/useOAuth', () => ({ useOAuth: () => ({ pending: null, error: null, signIn: jest.fn() }) }));
const mockReset = jest.fn();
let mockResetAvailable = true;
jest.mock('../../services/supabase.service', () => ({
  isPasswordResetAvailable: () => mockResetAvailable,
  supabaseService: { auth: { resetPasswordForEmail: (...a: unknown[]) => mockReset(...a) } },
}));

import { LoginScreen } from '../LoginScreen';

const props = { onSignIn: jest.fn(), onSignUp: jest.fn(), onGuest: jest.fn() };
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockResetAvailable = true;
});

describe('LoginScreen sign-in field', () => {
  it('takes an email or a username, with a keyboard and autofill hints that suit both', async () => {
    await render(<LoginScreen {...props} />);
    const field = screen.getByLabelText('Email or username');
    expect(field.props).toMatchObject({ autoCapitalize: 'none', autoCorrect: false, autoComplete: 'username', textContentType: 'username' });
    expect(field.props.keyboardType).toBe('default');
  });

  it('signs in with a username as typed', async () => {
    await render(<LoginScreen {...props} />);
    await type('Email or username', ' ann_x ');
    await type('Password', 'secret-1');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign In' }));
    expect(props.onSignIn).toHaveBeenCalledWith(' ann_x ', 'secret-1');
  });

  it('rejects a too short identifier before asking the server', async () => {
    await render(<LoginScreen {...props} />);
    await type('Email or username', 'an');
    await type('Password', 'secret-1');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign In' }));
    expect(screen.getByText('Enter a valid email address or username')).toBeTruthy();
    expect(props.onSignIn).not.toHaveBeenCalled();
  });

  it('shows the same error for an unknown username and a wrong password', async () => {
    props.onSignIn.mockRejectedValue({ code: 'invalid_credentials', message: 'Invalid login credentials' });
    await render(<LoginScreen {...props} />);
    await type('Password', 'bad-pass');
    for (const who of ['nobody', 'ann@example.com']) {
      await type('Email or username', who);
      await fireEvent.press(screen.getByRole('button', { name: 'Sign In' }));
      expect(screen.getByText('Invalid login credentials')).toBeTruthy();
    }
  });
});

describe('LoginScreen sign-up', () => {
  const open = async (): Promise<void> => {
    await render(<LoginScreen {...props} />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Sign Up' }));
  };

  it('validates the username before creating the account', async () => {
    await open();
    await type('Email address', 'a@x.com');
    await type('Password', 'secret-1');
    await type('Username', '1ann');
    await fireEvent.press(screen.getByRole('button', { name: 'Create Account' }));
    expect(screen.getByText(/must start with a letter/)).toBeTruthy();
    expect(props.onSignUp).not.toHaveBeenCalled();
  });

  it('says so when the username is taken', async () => {
    props.onSignUp.mockRejectedValue({ code: 'username_taken', message: 'Username is already taken' });
    await open();
    await type('Email address', 'a@x.com');
    await type('Password', 'secret-1');
    await type('Username', 'ann');
    await fireEvent.press(screen.getByRole('button', { name: 'Create Account' }));
    expect(props.onSignUp).toHaveBeenCalledWith('a@x.com', 'secret-1', 'ann');
    expect(screen.getByText('Username is already taken')).toBeTruthy();
  });
});

describe('LoginScreen forgot password', () => {
  const openForgot = async (typed = ''): Promise<void> => {
    await render(<LoginScreen {...props} />);
    if (typed) await type('Email or username', typed);
    await fireEvent.press(screen.getByRole('button', { name: 'Forgot password?' }));
  };

  it('is not offered when the web page for the link is not configured', async () => {
    mockResetAvailable = false;
    await render(<LoginScreen {...props} />);
    expect(screen.queryByText('Forgot password?')).toBeNull();
  });

  it('sends one request even when Send is tapped twice, and answers the same way', async () => {
    let finish: () => void = () => undefined;
    mockReset.mockReturnValue(new Promise<void>((resolve) => { finish = resolve; }));
    await openForgot('ann@example.com');
    expect(screen.getByLabelText('Email address').props.value).toBe('ann@example.com');
    const send = screen.getByRole('button', { name: 'Send reset link' });
    await fireEvent.press(send);
    await fireEvent.press(send);
    expect(mockReset).toHaveBeenCalledTimes(1);
    expect(mockReset).toHaveBeenCalledWith('ann@example.com');
    await act(async () => { finish(); });
    expect(screen.getByText("If that email exists, we've sent a reset link.")).toBeTruthy();
  });

  it('does not take a username: it asks for an email and sends nothing', async () => {
    await openForgot('ann_x');
    expect(screen.getByLabelText('Email address').props.value).toBe('');
    await type('Email address', 'ann_x');
    await fireEvent.press(screen.getByRole('button', { name: 'Send reset link' }));
    expect(screen.getByText('Enter the email address of your account')).toBeTruthy();
    expect(mockReset).not.toHaveBeenCalled();
  });

  it('shows a network failure instead of the confirmation', async () => {
    mockReset.mockRejectedValue({ name: 'AuthRetryableFetchError', message: 'Failed to fetch' });
    await openForgot('ann@example.com');
    await fireEvent.press(screen.getByRole('button', { name: 'Send reset link' }));
    expect(screen.getByText('Could not reach the server. Check your connection and try again.')).toBeTruthy();
    expect(screen.queryByText(/we've sent a reset link/)).toBeNull();
  });
});
