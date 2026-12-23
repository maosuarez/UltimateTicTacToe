import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen } from '@testing-library/react-native';

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const host = (name: string) => (p: Record<string, unknown>) => createElement(name, p);
  const stand: Record<string, unknown> = { Text: host('Text'), Modal: host('View'), ScrollView: host('View'), KeyboardAvoidingView: host('View'), TextInput: host('TextInput') };
  return new Proxy(actual, { get: (t, k) => (typeof k === 'string' && k in stand ? stand[k] : t[k as keyof typeof t]) });
});
jest.mock('../../services/supabase.service', () => ({ supabaseService: { auth: { signOut: jest.fn() } }, isSupabaseConfigured: () => false }));
jest.mock('../../services/transport/ws.service', () => ({ wsService: { disconnect: jest.fn() } }));

import { ProfileScreen } from '../ProfileScreen';

describe('Profile version', () => {
  it('shows the released version from the root package.json', async () => {
    const released = (JSON.parse(readFileSync(join(__dirname, '../../../../../package.json'), 'utf8')) as { version: string }).version;
    await render(<ProfileScreen onNavigate={jest.fn()} />);
    expect(screen.getByText(`Ultimate Tic Tac Toe · v${released}`)).toBeTruthy();
  });
});
