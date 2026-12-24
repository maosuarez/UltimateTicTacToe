// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import '@/services/i18n';

vi.mock('@/hooks/useActiveMatchGuard', () => ({
  useActiveMatchGuard: () => ({ isBlocked: false, closeBlockedModal: vi.fn() }),
}));
const startLocalGame = vi.fn();
vi.mock('../../stores/gameStore', () => ({
  useGameStore: (selector: (s: { startLocalGame: typeof startLocalGame; startAiGame: () => void }) => unknown) =>
    selector({ startLocalGame, startAiGame: vi.fn() }),
}));

import { useUserStore } from '../../stores/userStore';
import { ViewCreate } from '../CreatePage';

const navigate = vi.fn();
beforeEach(() => useUserStore.setState({ profile: { rating: 0 } as never, isGuest: false, error: null, isLoading: false }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

const renderCreate = (): void => { render(<ViewCreate navigate={navigate} playerName="Ana" />); };

describe('Create Game with the keyboard', () => {
  it('offers mode and time as groups of radio buttons that a screen reader can name', () => {
    renderCreate();
    expect(screen.getByRole('heading', { level: 1, name: 'Create Game' })).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Game Mode' })).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Time Control' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /^Local,/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /^Blitz,/ })).toBeChecked();
  });

  it('chooses a mode and a time, and starts the game with Ctrl+Enter', () => {
    renderCreate();
    fireEvent.click(screen.getByRole('radio', { name: /^Rapid,/ }));
    expect(screen.getByRole('radio', { name: /^Rapid,/ })).toBeChecked();
    fireEvent.keyDown(screen.getByRole('radio', { name: /^Rapid,/ }), { key: 'Enter', ctrlKey: true });
    expect(startLocalGame).toHaveBeenCalledWith('Ana', 'Player 2', expect.objectContaining({ unlimited: false }));
    expect(navigate).toHaveBeenCalledWith('game');
  });

  it('a plain Enter on a focused card starts nothing', () => {
    renderCreate();
    const card = screen.getByRole('radio', { name: /^Local,/ });
    card.focus();
    fireEvent.keyDown(card, { key: 'Enter' });
    expect(startLocalGame).not.toHaveBeenCalled();
  });

  it('offers only the rivals that can be played', () => {
    renderCreate();
    fireEvent.click(screen.getByRole('radio', { name: /^Against AI,/ }));
    const levels = within(screen.getByRole('radiogroup', { name: 'Choose your rival' })).getAllByRole('radio');
    expect(levels.map((r) => r.getAttribute('aria-label')?.split(',')[0])).toEqual(['Flattie', 'Tactician', 'Strategist']);
    for (const level of levels) expect(level).toBeEnabled();
  });

  it('Escape leaves for Home, but not while a dialog owns the keyboard', () => {
    renderCreate();
    const dialog = document.createElement('div');
    dialog.setAttribute('aria-modal', 'true');
    document.body.appendChild(dialog);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(navigate).not.toHaveBeenCalled();
    dialog.remove();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(navigate).toHaveBeenCalledWith('home');
  });
});
