// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';
import { useNetworkStore } from '@/stores/network.store';
import { GameSidePanel } from '../GameSidePanel';

const MOVES = [{ n: 1, by: 'X' as const, sb: 0, cell: 4 }, { n: 2, by: 'O' as const, sb: 4, cell: 0 }];
beforeEach(() => useNetworkStore.setState({ status: 'connected' }));
afterEach(() => { cleanup(); useNetworkStore.getState().reset(); });

describe('GameSidePanel', () => {
  it('offline shows only the moves: there is nobody to write to', () => {
    render(<GameSidePanel history={MOVES} mode="local" onSendChat={vi.fn()} />);
    expect(screen.getAllByRole('tab')).toHaveLength(1);
    expect(screen.getByText('A5')).toBeInTheDocument();
    expect(screen.getByText('E1')).toBeInTheDocument();
  });

  it('online sends a phrase during the match and reaches the moves with the arrow keys', () => {
    const onSendChat = vi.fn();
    render(<GameSidePanel history={MOVES} mode="online" onSendChat={onSendChat} />);
    fireEvent.click(screen.getByRole('button', { name: 'Nice move' }));
    expect(onSendChat).toHaveBeenCalledWith('niceMove');
    screen.getByRole('tab', { name: 'Chat' }).focus();
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    expect(screen.getByRole('tabpanel', { name: 'Moves · 2' })).toHaveTextContent('A5');
  });

  it('cannot send while the connection is down', () => {
    useNetworkStore.setState({ status: 'disconnected' });
    render(<GameSidePanel history={[]} mode="online" onSendChat={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Nice move' })).toBeDisabled();
  });

  it('lists every move of a long match', () => {
    const long = Array.from({ length: 60 }, (_, i) => ({ n: i + 1, by: i % 2 ? 'O' as const : 'X' as const, sb: i % 9, cell: 0 }));
    render(<GameSidePanel history={long} mode="local" onSendChat={vi.fn()} />);
    expect(screen.getByText('1.')).toBeInTheDocument();
    expect(screen.getByText('30.')).toBeInTheDocument();
  });
});
