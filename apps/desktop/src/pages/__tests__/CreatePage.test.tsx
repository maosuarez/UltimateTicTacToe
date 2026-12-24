// @vitest-environment jsdom
import '@/services/i18n';
import '@testing-library/jest-dom/vitest';
import { TIME_PRESETS, timed } from '@ultimate-tricki/game-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

let isBlocked = false;
const blockNewMatch = vi.fn(async () => false);
const isElsewhere = vi.fn(() => false);
vi.mock('@/stores/liveMatch.store', () => ({ useLiveMatchStore: { getState: () => ({ blockNewMatch, isBlocked: isElsewhere }) } }));
vi.mock('@/hooks/useActiveMatchGuard', () => ({
  useActiveMatchGuard: () => ({ isBlocked, closeBlockedModal: vi.fn() }),
}));
vi.mock('@/components/ui/ActiveMatchBlockedModal', () => ({ ActiveMatchBlockedModal: () => null }));

const startLocalGame = vi.fn();
const startAiGame = vi.fn();
vi.mock('../../stores/gameStore', () => ({
  useGameStore: (selector: (s: { startLocalGame: typeof startLocalGame; startAiGame: typeof startAiGame }) => unknown) =>
    selector({ startLocalGame, startAiGame }),
}));

import { useUserStore } from '../../stores/userStore';
import { ViewCreate } from '../CreatePage';

const navigate = vi.fn();

function setPlatform(platform: string): void {
  Object.defineProperty(window.navigator, 'platform', { value: platform, configurable: true });
}

beforeEach(() => {
  isBlocked = false;
  useUserStore.setState({ profile: { rating: 0 } as never, isGuest: false, error: null, isLoading: false });
  setPlatform('Win32');
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.clear();
});

describe('ViewCreate', () => {
  it.each([
    ['Online', true, []],
    ['Private Room', false, [false]],
  ])('sends the host rating when creating a %s room', async (card, isPublic, extra) => {
    useUserStore.setState({ profile: { rating: 1234 } as never });
    const onCreateRoom = vi.fn(() => 'ABC-123');
    render(<ViewCreate navigate={navigate} playerName="Ana" onCreateRoom={onCreateRoom} />);
    fireEvent.click(screen.getByText(card));
    fireEvent.keyDown(document, { key: 'Enter', ctrlKey: true });

    await waitFor(() => expect(onCreateRoom).toHaveBeenCalledWith('Ana', isPublic, 1234, TIME_PRESETS.blitz, ...extra));
  });

  describe('rated choice', () => {
    it('offers it only for private rooms, casual by default', () => {
      render(<ViewCreate navigate={navigate} playerName="Ana" onCreateRoom={vi.fn(() => 'ABC-123')} />);
      expect(screen.queryByRole('radio', { name: /^Casual,/ })).not.toBeInTheDocument();
      fireEvent.click(screen.getByText('Online'));
      expect(screen.queryByRole('radio', { name: /^Casual,/ })).not.toBeInTheDocument();
      expect(screen.getByText('Online · Rated')).toBeInTheDocument();
      fireEvent.click(screen.getByText('Private Room'));
      expect(screen.getByRole('radio', { name: /^Casual,/ })).toBeChecked();
      expect(screen.getByRole('radio', { name: /^Rated,/ })).not.toBeChecked();
      expect(screen.getByText('Private · Casual')).toBeInTheDocument();
    });

    it('creates a rated private room when chosen', async () => {
      useUserStore.setState({ profile: { rating: 1000 } as never });
      const onCreateRoom = vi.fn(() => 'ABC-123');
      render(<ViewCreate navigate={navigate} playerName="Ana" onCreateRoom={onCreateRoom} />);
      fireEvent.click(screen.getByText('Private Room'));
      fireEvent.click(screen.getByRole('radio', { name: /^Rated,/ }));
      expect(screen.getByText('Private · Rated')).toBeInTheDocument();
      fireEvent.keyDown(document, { key: 'Enter', ctrlKey: true });
      await waitFor(() => expect(onCreateRoom).toHaveBeenCalledWith('Ana', false, 1000, TIME_PRESETS.blitz, true));
    });
  });

  it('sends no rating for a guest and promises no number of points', async () => {
    useUserStore.setState({ profile: null, isGuest: true });
    const onCreateRoom = vi.fn(() => 'ABC-123');
    render(<ViewCreate navigate={navigate} playerName="Ana" onCreateRoom={onCreateRoom} />);
    fireEvent.click(screen.getByText('Online'));
    expect(screen.getByText('Online · Rated')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/±\s*\d/);
    fireEvent.keyDown(document, { key: 'Enter', ctrlKey: true });

    await waitFor(() => expect(onCreateRoom).toHaveBeenCalledWith('Ana', true, 0, TIME_PRESETS.blitz));
  });

  it('renders no template UI and clears legacy template storage', () => {
    localStorage.setItem('tricki_templates', '[]');
    localStorage.setItem('tricki_web_templates', '[]');

    render(<ViewCreate navigate={navigate} />);

    expect(screen.queryByText(/template/i)).not.toBeInTheDocument();
    expect(localStorage.getItem('tricki_templates')).toBeNull();
    expect(localStorage.getItem('tricki_web_templates')).toBeNull();
  });

  it('shows Ctrl on Windows/Linux and ⌘ on macOS', () => {
    render(<ViewCreate navigate={navigate} />);
    expect(screen.getByText('Ctrl')).toBeInTheDocument();
    cleanup();

    setPlatform('MacIntel');
    render(<ViewCreate navigate={navigate} />);
    expect(screen.getByText('⌘')).toBeInTheDocument();
    expect(screen.queryByText('Ctrl')).not.toBeInTheDocument();
  });

  it.each([{ ctrlKey: true }, { metaKey: true }])('creates the game on %o + Enter and prevents the default', (mod) => {
    render(<ViewCreate navigate={navigate} playerName="Mao" />);

    const notPrevented = fireEvent.keyDown(document, { key: 'Enter', ...mod });

    expect(notPrevented).toBe(false);
    expect(startLocalGame).toHaveBeenCalledWith('Mao', 'Player 2', TIME_PRESETS.blitz);
    expect(navigate).toHaveBeenCalledWith('game');
  });

  it('uses the latest settings, not the ones from first render', () => {
    render(<ViewCreate navigate={navigate} playerName="Mao" />);
    fireEvent.click(screen.getByText('Rapid'));

    fireEvent.keyDown(document, { key: 'Enter', ctrlKey: true });

    expect(startLocalGame).toHaveBeenCalledWith('Mao', 'Player 2', TIME_PRESETS.rapid);
  });

  it('starts a custom game with the time shown in its fields', () => {
    render(<ViewCreate navigate={navigate} playerName="Mao" />);
    fireEvent.click(screen.getByText('Custom'));
    expect(screen.getAllByRole('spinbutton').map((i) => (i as HTMLInputElement).value)).toEqual(['7', '4']);
    fireEvent.keyDown(document, { key: 'Enter', ctrlKey: true });
    expect(startLocalGame).toHaveBeenCalledWith('Mao', 'Player 2', timed(420, 4));
  });

  it('returns home on Escape', () => {
    render(<ViewCreate navigate={navigate} />);

    const notPrevented = fireEvent.keyDown(document, { key: 'Escape' });

    expect(notPrevented).toBe(false);
    expect(navigate).toHaveBeenCalledWith('home');
  });

  it('starts and leaves with the mouse too', () => {
    render(<ViewCreate navigate={navigate} playerName="Mao" />);

    fireEvent.click(screen.getByRole('button', { name: 'Start Local Game' }));
    expect(startLocalGame).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Home' }));
    expect(navigate).toHaveBeenLastCalledWith('home');
  });

  it('shows who plays whom', () => {
    useUserStore.setState({ profile: { rating: 1234 } as never });
    render(<ViewCreate navigate={navigate} playerName="Mao" />);
    expect(screen.getByText('ELO 1234')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Against AI'));
    expect(screen.getByTitle('Flattie')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Play against Flattie' })).toBeEnabled();
  });

  it('does nothing on the create shortcut when creation is disabled', () => {
    render(<ViewCreate navigate={navigate} />);
    fireEvent.click(screen.getByText('Online'));

    fireEvent.keyDown(document, { key: 'Enter', ctrlKey: true });

    expect(screen.getByRole('button', { name: 'Create Public Room' })).toBeDisabled();
    expect(blockNewMatch).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('ignores shortcuts while the active-match modal is open', () => {
    isBlocked = true;
    render(<ViewCreate navigate={navigate} />);

    fireEvent.keyDown(document, { key: 'Enter', ctrlKey: true });
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(startLocalGame).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  describe('while the username is unknown', () => {
    const unknown = (error: string | null): void =>
      useUserStore.setState({ profile: null, isGuest: false, isLoading: error === null, error, session: { userId: 'u1' } as never });

    it.each(['Online', 'Private Room'])('blocks %s rooms: button, shortcut and notice', (card) => {
      unknown(null);
      const onCreateRoom = vi.fn(() => 'ABC-123');
      render(<ViewCreate navigate={navigate} playerName="Player" onCreateRoom={onCreateRoom} />);
      fireEvent.click(screen.getByText(card));
      expect(screen.getByText('Loading your username…')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /create (public|private) room/i })).toBeDisabled();
      fireEvent.keyDown(document, { key: 'Enter', ctrlKey: true });
      expect(onCreateRoom).not.toHaveBeenCalled();
    });

    it('offers Retry after a failed read, which reloads the profile', () => {
      unknown('offline');
      const fetchProfile = vi.fn(async () => {});
      useUserStore.setState({ fetchProfile });
      render(<ViewCreate navigate={navigate} playerName="Player" onCreateRoom={vi.fn(() => 'ABC-123')} />);
      fireEvent.click(screen.getByText('Online'));
      expect(screen.getByText(/Could not load your username/)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
      expect(fetchProfile).toHaveBeenCalledWith('u1');
    });

    it('still starts a local game', () => {
      unknown(null);
      render(<ViewCreate navigate={navigate} playerName="Player" onCreateRoom={vi.fn(() => 'ABC-123')} />);
      fireEvent.keyDown(document, { key: 'Enter', ctrlKey: true });
      expect(startLocalGame).toHaveBeenCalledWith('Player', 'Player 2', TIME_PRESETS.blitz);
    });

    it('never blocks a guest', async () => {
      useUserStore.setState({ profile: null, isGuest: true, error: null });
      const onCreateRoom = vi.fn(() => 'ABC-123');
      render(<ViewCreate navigate={navigate} playerName="Guest_1" onCreateRoom={onCreateRoom} />);
      fireEvent.click(screen.getByText('Online'));
      fireEvent.keyDown(document, { key: 'Enter', ctrlKey: true });
      await waitFor(() => expect(onCreateRoom).toHaveBeenCalledWith('Guest_1', true, 0, TIME_PRESETS.blitz));
    });
  });
});
