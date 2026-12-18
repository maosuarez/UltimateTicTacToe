import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TIME_PRESETS } from '@ultimate-tricki/game-core';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/hooks/useOnlineGame', () => ({
  useOnlineGame: () => ({ sendMove: vi.fn(), sendResign: vi.fn(), sendChat: vi.fn(), cleanupRoom: vi.fn(), reset: vi.fn() }),
}));
vi.mock('@/services/supabase.service', () => ({ supabaseService: {}, isSupabaseConfigured: () => false }));

import { useGameStore } from '@/stores/gameStore';
import PlayPage from '../page';

const grid = (): HTMLElement => {
  const el = document.querySelector<HTMLElement>('.game-grid');
  if (!el) throw new Error('no grid');
  return el;
};

beforeEach(() => useGameStore.getState().startLocalGame('Ana', 'Luis', TIME_PRESETS.blitz));
afterEach(() => {
  cleanup();
  useGameStore.getState().resetGame();
});

// Narrow windows hide the side panels, so a dialog inside the grid could be
// hidden with them or push the board out of its column.
describe('PlayPage dialogs', () => {
  it('shows the resign confirmation outside the grid', () => {
    render(<PlayPage />);
    const panels = grid().children.length;
    fireEvent.click(screen.getByRole('button', { name: 'Resign' }));
    expect(grid()).not.toContainElement(screen.getByText('Resign Match?'));
    expect(grid().children).toHaveLength(panels);
  });

  it('shows the result outside the grid', () => {
    render(<PlayPage />);
    const panels = grid().children.length;
    act(() => useGameStore.getState().applyServerTermination('X', 'timeout'));
    expect(grid()).not.toContainElement(screen.getByRole('dialog'));
    expect(grid().children).toHaveLength(panels);
  });
});
