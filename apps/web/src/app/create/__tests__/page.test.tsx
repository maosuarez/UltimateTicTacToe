import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { TIME_PRESETS, timed } from '@ultimate-tricki/game-core';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

let isBlocked = false;
vi.mock('@/hooks/useActiveMatchGuard', () => ({
  useActiveMatchGuard: () => ({ isBlocked, closeBlockedModal: vi.fn() }),
}));
vi.mock('@/components/ui/ActiveMatchBlockedModal', () => ({ ActiveMatchBlockedModal: () => null }));

const EMAIL = 'jane.doe@x.com';
let authSession: { session: { email: string; userId: string } | null; isGuest: boolean } = {
  session: { email: EMAIL, userId: 'u1' }, isGuest: false,
};
vi.mock('@/hooks/useAuthSession', () => ({ useAuthSession: () => authSession }));
const { createRoom, joinRoom, listWaiting } = vi.hoisted(() => ({ createRoom: vi.fn(), joinRoom: vi.fn(), listWaiting: vi.fn() }));
vi.mock('@/services/supabase.service', () => ({ supabaseService: { rooms: { listWaiting } }, isSupabaseConfigured: () => true }));
vi.mock('@/hooks/useOnlineGame', () => ({ useOnlineGame: () => ({ createRoom, joinRoom, reset: vi.fn() }) }));

const startLocalGame = vi.fn();
vi.mock('@/stores/gameStore', () => ({
  useGameStore: (selector: (s: { startLocalGame: typeof startLocalGame }) => unknown) => selector({ startLocalGame }),
}));

import '@/services/i18n';
import { useUserStore } from '@/stores/userStore';
import CreatePage from '../page';

function setPlatform(platform: string): void {
  Object.defineProperty(window.navigator, 'platform', { value: platform, configurable: true });
}

beforeEach(() => {
  isBlocked = false;
  authSession = { session: { email: EMAIL, userId: 'u1' }, isGuest: false };
  useUserStore.setState({ username: 'nova', usernameFailed: false, loadUsername: vi.fn(async () => {}), loadRating: async () => 0 });
  setPlatform('Linux x86_64');
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.clear();
});

describe('CreatePage (web)', () => {
  it('renders no template UI and clears legacy template storage', () => {
    localStorage.setItem('tricki_web_templates', '[]');
    localStorage.setItem('tricki_templates', '[]');

    render(<CreatePage />);

    expect(screen.queryByText(/template/i)).not.toBeInTheDocument();
    expect(localStorage.getItem('tricki_web_templates')).toBeNull();
    expect(localStorage.getItem('tricki_templates')).toBeNull();
  });

  it('offers game mode and time as radio groups', () => {
    render(<CreatePage />);
    const groups = screen.getAllByRole('radiogroup');
    expect(groups).toHaveLength(2);
    expect(screen.getByRole('radio', { name: /^Local/ })).toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: /^Private Room/ }));
    expect(screen.getByRole('radio', { name: /^Private Room/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /^Local/ })).not.toBeChecked();
  });

  it('shows Ctrl on Windows/Linux and ⌘ on macOS', () => {
    render(<CreatePage />);
    expect(screen.getByText('Ctrl')).toBeInTheDocument();
    cleanup();

    setPlatform('MacIntel');
    render(<CreatePage />);
    expect(screen.getByText('⌘')).toBeInTheDocument();
  });

  it('creates the game on Cmd/Ctrl+Enter and prevents the default', () => {
    render(<CreatePage />);

    expect(fireEvent.keyDown(document, { key: 'Enter', metaKey: true })).toBe(false);
    expect(startLocalGame).toHaveBeenCalledWith('nova', 'Player 2', TIME_PRESETS.blitz);
    expect(push).toHaveBeenCalledWith('/play');
  });

  it('returns home on Escape or the Cancel row', () => {
    render(<CreatePage />);

    expect(fireEvent.keyDown(document, { key: 'Escape' })).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));

    expect(push).toHaveBeenCalledTimes(2);
    expect(push).toHaveBeenCalledWith('/');
  });

  it('creates the game when the shortcut row is clicked', () => {
    render(<CreatePage />);

    fireEvent.click(screen.getByRole('button', { name: /create game/i }));

    expect(startLocalGame).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['Online', true, []],
    ['Private Room', false, [false]],
  ])('sends the host rating when creating a %s room', async (radio, isPublic, extra) => {
    useUserStore.setState({ loadRating: async () => 1234 });
    render(<CreatePage />);
    fireEvent.click(screen.getByRole('radio', { name: new RegExp(`^${radio}`) }));
    fireEvent.keyDown(document, { key: 'Enter', ctrlKey: true });

    await waitFor(() => expect(createRoom).toHaveBeenCalledWith('nova', isPublic, 1234, TIME_PRESETS.blitz, ...extra));
    expect(push).toHaveBeenCalledWith('/lobby');
  });

  it('creates the room with no rating for a guest', async () => {
    useUserStore.setState({ loadRating: async () => null });
    render(<CreatePage />);
    fireEvent.click(screen.getByRole('radio', { name: /^Private Room/ }));
    fireEvent.keyDown(document, { key: 'Enter', ctrlKey: true });

    await waitFor(() => expect(createRoom).toHaveBeenCalledWith('nova', false, 0, TIME_PRESETS.blitz, false));
  });

  describe('rated choice', () => {
    it('offers it only for private rooms, casual by default', () => {
      render(<CreatePage />);
      expect(screen.queryByRole('radio', { name: /^Casual/ })).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('radio', { name: /^Online/ }));
      expect(screen.queryByRole('radio', { name: /^Casual/ })).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('radio', { name: /^Private Room/ }));
      expect(screen.getByRole('radio', { name: /^Casual/ })).toBeChecked();
      expect(screen.getByRole('radio', { name: /^Rated/ })).not.toBeChecked();
      expect(screen.getByText('No, ratings stay the same')).toBeInTheDocument();
    });

    it('creates a rated private room when chosen', async () => {
      useUserStore.setState({ loadRating: async () => 1000 });
      render(<CreatePage />);
      fireEvent.click(screen.getByRole('radio', { name: /^Private Room/ }));
      fireEvent.click(screen.getByRole('radio', { name: /^Rated/ }));
      expect(screen.getByText('Yes, depends on both ratings')).toBeInTheDocument();
      fireEvent.keyDown(document, { key: 'Enter', ctrlKey: true });
      await waitFor(() => expect(createRoom).toHaveBeenCalledWith('nova', false, 1000, TIME_PRESETS.blitz, true));
    });
  });

  it('online, joins the room that waits with the same time', async () => {
    listWaiting.mockResolvedValueOnce([{ code: 'GOOD', isPublic: true, baseSeconds: 300, hostId: 'other' }]);
    render(<CreatePage />);
    fireEvent.click(screen.getByRole('radio', { name: /^Online/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Find a rival' }));
    await waitFor(() => expect(joinRoom).toHaveBeenCalledWith('GOOD', 'nova'));
    expect(createRoom).not.toHaveBeenCalled();
    expect(push).toHaveBeenCalledWith('/lobby');
  });

  it('never promises a number of rating points', () => {
    render(<CreatePage />);
    fireEvent.click(screen.getByRole('radio', { name: /^Online/ }));
    expect(screen.getByText('Yes, depends on both ratings')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/±\s*\d/);
  });

  it('lets a restored guest without email start a game', () => {
    authSession = { session: { email: '', userId: 'g1' }, isGuest: true };
    useUserStore.setState({ username: null });
    render(<CreatePage />);

    expect(screen.getByRole('button', { name: /create game/i })).toBeEnabled();
    fireEvent.keyDown(document, { key: 'Enter', ctrlKey: true });

    expect(startLocalGame).toHaveBeenCalledWith('Guest', 'Player 2', TIME_PRESETS.blitz);
  });

  it('starts a custom game with the time shown in the summary', () => {
    render(<CreatePage />);
    fireEvent.click(screen.getByText('Custom'));
    const [minutes, increment] = screen.getAllByRole('spinbutton');
    fireEvent.change(minutes, { target: { value: '12' } });
    fireEvent.change(increment, { target: { value: '90' } });

    expect(screen.getByText('12+60', { selector: 'dd' })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Enter', ctrlKey: true });
    expect(startLocalGame).toHaveBeenCalledWith('nova', 'Player 2', timed(720, 60));
  });

  it('ignores shortcuts while the active-match modal is open', () => {
    isBlocked = true;
    render(<CreatePage />);

    fireEvent.keyDown(document, { key: 'Enter', ctrlKey: true });
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(startLocalGame).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  describe('while the username is unknown', () => {
    const waitFor_ = (failed: boolean): void => {
      useUserStore.setState({ username: null, usernameFailed: failed });
    };

    it('still starts a local game, with a neutral name', () => {
      waitFor_(false);
      render(<CreatePage />);
      fireEvent.keyDown(document, { key: 'Enter', ctrlKey: true });
      expect(startLocalGame).toHaveBeenCalledWith('Player', 'Player 2', TIME_PRESETS.blitz);
    });

    it.each(['Online', 'Private Room'])('blocks %s rooms with a notice, button and shortcuts', (radio) => {
      waitFor_(false);
      render(<CreatePage />);
      fireEvent.click(screen.getByRole('radio', { name: new RegExp(`^${radio}`) }));
      expect(screen.getByText('Loading your username…')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /create (public|private) room/i })).toBeDisabled();
      expect(screen.getByRole('button', { name: /create game/i })).toBeDisabled();
      fireEvent.keyDown(document, { key: 'Enter', ctrlKey: true });
      expect(createRoom).not.toHaveBeenCalled();
      expect(document.body.textContent).not.toContain('jane.doe');
    });

    it('offers a retry after a failed read and then creates the room with the username', async () => {
      waitFor_(true);
      // The mount-time read fails; only the user's retry succeeds.
      const loadUsername = vi.fn(async () => {
        if (loadUsername.mock.calls.length > 1) useUserStore.setState({ username: 'nova', usernameFailed: false });
      });
      useUserStore.setState({ loadUsername });
      render(<CreatePage />);
      fireEvent.click(screen.getByRole('radio', { name: /^Online/ }));
      expect(screen.getByText(/Could not load your username/)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
      await waitFor(() => expect(screen.getByRole('button', { name: /create public room/i })).toBeEnabled());
      fireEvent.keyDown(document, { key: 'Enter', ctrlKey: true });
      await waitFor(() => expect(createRoom).toHaveBeenCalledWith('nova', true, 0, TIME_PRESETS.blitz));
    });
  });
});
