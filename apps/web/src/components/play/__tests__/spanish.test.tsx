// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { setAppLanguage } from '@/services/i18n';
import { act } from '@testing-library/react';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('next/link', () => ({ default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));

import { ResultModal } from '@/components/game/ResultModal';
import { ActiveMatchBlockedModal } from '@/components/ui/ActiveMatchBlockedModal';
import { ErrorFallback } from '@/components/ui/ErrorFallback';
import { BoardPanel } from '../BoardPanel';
import { HistoryPanel } from '../HistoryPanel';
import { IdleCard } from '../IdleCard';
import { MatchChat } from '../MatchChat';
import { MoveList } from '../MoveList';
import { PlayerCard } from '../PlayerCard';
import { ResignDialog } from '../ResignDialog';

beforeEach(async () => { await setAppLanguage('es'); });
afterEach(async () => { cleanup(); await setAppLanguage('en'); useGameStore.getState().resetGame(); });

const resultProps = {
  kind: 'victory' as const, winner: 'X' as const, terminationReason: 'resignation' as const, playerX: 'Ana', playerO: 'Leo',
  xCaptures: 3, oCaptures: 1, movesCount: 42, durationSeconds: 150, mode: 'online' as const,
  onClose: vi.fn(), onRematch: vi.fn(), onNavigateHome: vi.fn(), onNavigateReplay: vi.fn(), blueColor: '#3B82F6', redColor: '#EF4444',
};

describe('match screen in Spanish', () => {
  it('result dialog: title, reason, stats, winner and buttons', () => {
    render(<ResultModal {...resultProps} ratedLabel="Clasificada" />);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Victoria')).toBeInTheDocument();
    expect(within(dialog).getByText('Abandono · En línea · Clasificada')).toBeInTheDocument();
    for (const label of ['Movimientos', 'Tableros X', 'Tableros O', 'Duración', 'GANADOR']) expect(within(dialog).getByText(label)).toBeInTheDocument();
    expect(within(dialog).getByText('3 tableros')).toBeInTheDocument();
    expect(within(dialog).getByText('1 tablero')).toBeInTheDocument();
    for (const name of ['Inicio', 'Ver Repetición', 'Revancha']) expect(within(dialog).getByRole('button', { name })).toBeInTheDocument();
  });

  it('local result announces the winning side', () => {
    render(<ResultModal {...resultProps} mode="local" terminationReason={null} />);
    expect(screen.getByText('Ganó el jugador X')).toBeInTheDocument();
    expect(screen.getByText('Partida terminada · Partida local')).toBeInTheDocument();
  });

  it('resign and blocked-match dialogs', () => {
    render(<><ResignDialog online onCancel={vi.fn()} onConfirm={vi.fn()} /><ActiveMatchBlockedModal isOpen onClose={vi.fn()} /></>);
    expect(screen.getByRole('dialog', { name: '¿Rendirte?' })).toBeInTheDocument();
    const blocked = screen.getByRole('dialog', { name: 'Partida en curso' });
    expect(within(blocked).getByText('Debes terminar o abandonar la partida activa antes de empezar otra.')).toBeInTheDocument();
    expect(within(blocked).getByRole('button', { name: 'Volver a la partida' })).toBeInTheDocument();
    expect(within(blocked).getByRole('button', { name: 'Cancelar' })).toBeInTheDocument();
  });

  it('turn text, sub-board hint and resign button', () => {
    useGameStore.getState().startLocalGame('Ana', 'Jugador 2', { unlimited: true });
    render(<BoardPanel onMove={vi.fn()} onResign={vi.fn()} />);
    expect(screen.getByText('Turno de Ana')).toBeInTheDocument();
    expect(screen.getByText('La partida puede continuar en cualquier subtablero abierto')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Rendirse/ })).toBeInTheDocument();
  });

  it('history tabs, empty chat, idle card and plural boards', () => {
    useGameStore.getState().startLocalGame('Ana', 'Leo', { unlimited: true });
    const { unmount } = render(<HistoryPanel onSendChat={vi.fn()} />);
    expect(screen.getByRole('tablist', { name: 'Historial de la partida' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Eventos' })).toBeInTheDocument();
    expect(screen.getByText('Movimientos · 0')).toBeInTheDocument();
    unmount();
    render(<><IdleCard /><MatchChat onSend={vi.fn()} /><PlayerCard name="Ana" color="red" textColor="red" side="X" timeLabel="05:00" active captures={1} isYou /></>);
    expect(screen.getByText('Ninguna partida activa')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crear Partida' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Escribe un mensaje...')).toBeInTheDocument();
    expect(screen.getByText('Lado X')).toBeInTheDocument();
    expect(screen.getByText('1 tablero')).toBeInTheDocument();
    expect(screen.getByText('TÚ')).toBeInTheDocument();
  });

  it('move list title', () => {
    render(<MoveList history={[]} />);
    expect(screen.getByText('Movimientos · 0')).toBeInTheDocument();
  });

  it('error boundary card', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<ErrorFallback error={new Error('x')} onRetry={vi.fn()} />);
    expect(screen.getByText('Algo salió mal')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  it('system lines and a open dialog follow a language switch', async () => {
    useNetworkStore.getState().addChatItem('system', '', Date.UTC(2026, 11, 19, 15, 5), 'sys', { key: 'lobby.sys.joined', name: 'Leo' });
    render(<><MatchChat onSend={vi.fn()} /><ResignDialog online={false} onCancel={vi.fn()} onConfirm={vi.fn()} /></>);
    expect(screen.getByText('Leo se unió')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: '¿Rendirte?' })).toBeInTheDocument();
    await act(async () => { await setAppLanguage('en'); });
    expect(screen.getByText('Leo joined')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Resign Match?' })).toBeInTheDocument();
    useNetworkStore.getState().reset();
  });
});
