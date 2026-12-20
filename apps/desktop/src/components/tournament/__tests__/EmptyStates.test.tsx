// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';
import type { OnlineTournament } from '@ultimate-tricki/types';

let lobbyState: { lobby: OnlineTournament[]; status: 'loading' | 'ready' | 'error'; error: string | null } = { lobby: [], status: 'ready', error: null };
const refresh = vi.fn();
vi.mock('@/hooks/useOnlineLobby', () => ({ useOnlineLobby: () => ({ ...lobbyState, refresh }) }));
vi.mock('@/stores/tournamentStore', () => ({
  useOnlineTournamentStore: (selector: (s: { open: () => Promise<void>; actionError: null }) => unknown) =>
    selector({ open: () => Promise.resolve(), actionError: null }),
}));
vi.mock('@/components/tournament/CreateTournamentModal', () => ({ CreateTournamentModal: () => <div role="dialog" aria-label="create" /> }));

import { OnlineTournamentLobby } from '../OnlineTournamentLobby';
import { ModelPicker } from '../ModelPicker';

const t = (id: string, status: OnlineTournament['status']): OnlineTournament => ({
  id, title: id, hostId: 'h', maxParticipants: 4, isPublic: true, gamesPerPairing: 2, absenceTimeoutMinutes: 5, status,
  championParticipantId: null, participantCount: 1, entrantUserIds: [], createdAt: 'a', startedAt: null, completedAt: null,
});

afterEach(() => { cleanup(); lobbyState = { lobby: [], status: 'ready', error: null }; });

it('lobby: empty state offers Create Tournament to signed-in players only', () => {
  render(<OnlineTournamentLobby currentUserId="me" />);
  expect(screen.getByTestId('empty-tournaments')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Create a tournament' }));
  expect(screen.getByRole('dialog', { name: 'create' })).toBeInTheDocument();
  cleanup();
  render(<OnlineTournamentLobby currentUserId={null} />);
  expect(screen.getByTestId('empty-tournaments')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Create a tournament' })).toBeNull();
});

it('lobby: a filter without results is not the empty state and clears', () => {
  lobbyState.lobby = [t('Open Room', 'registering')];
  render(<OnlineTournamentLobby currentUserId="me" />);
  fireEvent.click(screen.getByRole('tab', { name: 'Finished' }));
  expect(screen.getByTestId('no-results')).toBeInTheDocument();
  expect(screen.queryByTestId('empty-tournaments')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(screen.getByText('Open Room')).toBeInTheDocument();
});

it('lobby: a failure keeps the old list and offers Retry, and never shows the empty design', () => {
  lobbyState = { lobby: [t('Open Room', 'registering')], status: 'error', error: 'boom' };
  render(<OnlineTournamentLobby currentUserId="me" />);
  expect(screen.getByText('Open Room')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(refresh).toHaveBeenCalled();
  cleanup();
  lobbyState = { lobby: [], status: 'error', error: 'boom' };
  render(<OnlineTournamentLobby currentUserId="me" />);
  expect(screen.queryByTestId('empty-tournaments')).toBeNull();
});

it('model picker: no models shows the design and the action opens the builder', () => {
  const onOpenBuilder = vi.fn();
  render(<ModelPicker models={[]} selected={new Set()} registeringId={null} onToggle={vi.fn()} onRegister={vi.fn()} onOpenBuilder={onOpenBuilder} />);
  expect(screen.getByTestId('empty-models')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Open AI Builder' }));
  expect(onOpenBuilder).toHaveBeenCalled();
});

it('model library: no models shows the compact design, hidden from screen readers', async () => {
  const { ModelLibraryModal } = await import('@/components/builder/ModelLibraryModal');
  const { container } = render(<ModelLibraryModal open onClose={vi.fn()} models={[]} hasBlocks={false} onOpen={vi.fn(() => true)} onPlay={vi.fn(() => true)} onDelete={vi.fn()} />);
  expect(screen.getByTestId('empty-models-library')).toBeInTheDocument();
  expect(container.ownerDocument.querySelector('[data-testid="empty-models-library"] svg')).toHaveAttribute('aria-hidden', 'true');
});
