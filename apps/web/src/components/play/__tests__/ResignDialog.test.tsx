import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '@/services/i18n';
import { cleanup, render, screen } from '@testing-library/react';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { ResignDialog } from '../ResignDialog';

afterEach(() => { cleanup(); useNetworkStore.getState().reset(); useGameStore.getState().resetGame(); });

describe('ResignDialog', () => {
  it.each([
    ['rated', true, /your rating changes/i],
    ['casual', false, /ratings stay the same/i],
  ] as const)('online %s: says what the resignation costs', (_name, rated, text) => {
    useGameStore.getState().startOnlineGame('Ana', 'Leo', { unlimited: true });
    useNetworkStore.setState({ rated, myUserId: 'a', opponentUserId: 'b', myIsGuest: false, opponentIsGuest: false });
    render(<ResignDialog onCancel={vi.fn()} onConfirm={vi.fn()} />);
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('local: the other player wins', () => {
    useGameStore.getState().startLocalGame('Ana', 'Leo', { unlimited: true });
    render(<ResignDialog onCancel={vi.fn()} onConfirm={vi.fn()} />);
    expect(screen.getByText(/the other player wins/)).toBeInTheDocument();
  });
});
