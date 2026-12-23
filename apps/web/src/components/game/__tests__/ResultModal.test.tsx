// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import i18n from '@/services/i18n';
import { ResultModal, resultHeader, type ResultModalProps } from '../ResultModal';

function renderModal(overrides: Partial<ResultModalProps> = {}) {
  const props: ResultModalProps = {
    kind: 'victory',
    winner: 'X',
    terminationReason: 'grid_victory',
    playerX: 'Alice',
    playerO: 'Bot',
    xCaptures: 3,
    oCaptures: 1,
    movesCount: 42,
    durationSeconds: 150,
    mode: 'ai',
    onClose: vi.fn(),
    onRematch: vi.fn(),
    onNavigateHome: vi.fn(),
    onNavigateReplay: vi.fn(),
    blueColor: '#3B82F6',
    redColor: '#EF4444',
    ...overrides,
  };
  render(<ResultModal {...props} />);
  return props;
}

afterEach(cleanup);

describe('ResultModal', () => {
  it('shows the stored rating change inside the dialog', () => {
    renderModal({ mode: 'online', rating: { status: 'rated', change: 24, newRating: 1024 } });
    expect(within(screen.getByRole('dialog')).getByTestId('result-rating-change')).toHaveTextContent('+24');
  });


  it('renders victory with an opaque surface and outcome glow', () => {
    renderModal();
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('data-kind', 'victory');
    expect(dialog.style.backgroundColor).toBe('var(--surface)');
    expect(dialog.style.backgroundImage).toContain('rgba(34, 197, 94, 0.22)');
    expect(screen.getByText('Victory')).toBeInTheDocument();
    expect(screen.getByText('🏆')).toBeInTheDocument();
    expect(screen.getByText('Grid Victory · vs Agent')).toBeInTheDocument();
  });

  it('renders defeat when the bot wins and badges the bot as winner', () => {
    renderModal({ kind: 'defeat', winner: 'O' });
    expect(screen.getByText('Defeat')).toBeInTheDocument();
    expect(screen.getByText('💀')).toBeInTheDocument();
    expect(within(screen.getByTestId('result-player-O')).getByText('WINNER')).toBeInTheDocument();
    expect(within(screen.getByTestId('result-player-X')).queryByText('WINNER')).toBeNull();
  });

  it('renders draw with no winner badge', () => {
    renderModal({ kind: 'draw', winner: 'draw', terminationReason: null });
    expect(screen.getByText('Draw')).toBeInTheDocument();
    expect(screen.getByText('🤝')).toBeInTheDocument();
    expect(screen.queryByText('WINNER')).toBeNull();
    expect(screen.getByText('Match Finished · vs Agent')).toBeInTheDocument();
  });

  it('announces the winning side in local mode', () => {
    renderModal({ mode: 'local', winner: 'O' });
    expect(screen.getByText('Player O Won')).toBeInTheDocument();
    expect(screen.getByText('Grid Victory · Local Match')).toBeInTheDocument();
  });

  it('computes stats from captures, moves and elapsed clocks', () => {
    renderModal();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('02:30')).toBeInTheDocument();
    expect(screen.getByText('3 boards')).toBeInTheDocument();
    expect(screen.getByText('1 board')).toBeInTheDocument();
  });

  it('shows --:-- when no time elapsed', () => {
    renderModal({ durationSeconds: 0 });
    expect(screen.getByText('--:--')).toBeInTheDocument();
  });

  it('closes on Escape and stops listening after unmount', () => {
    const props = renderModal();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(props.onClose).toHaveBeenCalledTimes(1);
    cleanup();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on backdrop click but not on card click', () => {
    const props = renderModal();
    fireEvent.click(screen.getByRole('dialog'));
    expect(props.onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('result-modal-backdrop'));
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it('wires action buttons and hides optional ones', () => {
    const props = renderModal();
    fireEvent.click(screen.getByText('Home'));
    expect(props.onNavigateHome).toHaveBeenCalled();
    fireEvent.click(screen.getByText('Rematch'));
    expect(props.onRematch).toHaveBeenCalled();
    cleanup();
    renderModal({ onRematch: undefined, onNavigateReplay: undefined });
    expect(screen.queryByText('Rematch')).toBeNull();
    expect(screen.queryByText('View Replay')).toBeNull();
  });

  it.each([
    ['idle', 'Rematch', true, null],
    ['waiting', 'Rematch', false, 'Waiting for Ana…'],
    ['silent', 'Rematch', true, 'Ana is not answering. You can ask again.'],
    ['invited', 'Accept rematch', true, 'Ana wants to play again'],
    ['starting', 'Rematch', false, 'Starting the rematch…'],
    ['left', 'Rematch', false, 'Ana has left'],
  ] as const)('online rematch %s: "%s", enabled %s', (phase, label, enabled, note) => {
    renderModal({ rematch: { phase, rival: 'Ana' } });
    const button = screen.getByRole('button', { name: label }) as HTMLButtonElement;
    expect(button.disabled).toBe(!enabled);
    if (note) expect(screen.getByText(note)).toBeTruthy();
  });
});

describe('ResultModal extraActions', () => {
  it('renders platform-specific actions', () => {
    renderModal({ extraActions: <button>Save match</button> });
    expect(screen.getByText('Save match')).toBeInTheDocument();
  });
});

describe('resultHeader', () => {
  it('does not claim the rating stays put after an online draw', () => {
    expect(resultHeader(i18n.t, 'draw', 'draw', 'online', null).subtitle).toBe('Match Finished · Online');
  });


  it('maps online termination reasons', () => {
    expect(resultHeader(i18n.t, 'defeat', 'O', 'online', 'resignation')).toEqual({ title: 'Defeat', subtitle: 'Resignation · Online' });
    expect(resultHeader(i18n.t, 'victory', 'X', 'online', 'abandonment').subtitle).toBe('Disconnected · Online');
  });
});
