// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { CreateOnlineTournamentInput } from '@ultimate-tricki/types';

vi.mock('@/hooks/useLocalModels', () => ({
  useLocalModels: () => ({ models: [], retryRegistration: vi.fn(), remove: vi.fn() }),
}));
vi.mock('@/hooks/useCommunityModels', () => ({
  useCommunityModels: () => ({ models: [], status: 'ready', error: null, refresh: vi.fn() }),
}));
vi.mock('@/hooks/useCommunityModelDetail', () => ({
  useCommunityModelDetail: () => ({ detail: null, status: 'idle', error: null }),
}));

const createMock = vi.fn<(input: CreateOnlineTournamentInput, userId: string) => Promise<string | null>>();
const clearActionErrorMock = vi.fn();
let busy = false;
let actionError: string | null = null;

vi.mock('@/stores/tournamentStore', () => ({
  useOnlineTournamentStore: (
    selector: (s: {
      create: typeof createMock;
      busy: boolean;
      actionError: string | null;
      clearActionError: typeof clearActionErrorMock;
    }) => unknown,
  ) => selector({ create: createMock, busy, actionError, clearActionError: clearActionErrorMock }),
}));

import { CreateTournamentModal } from '../CreateTournamentModal';

afterEach(() => {
  cleanup();
  createMock.mockReset();
  clearActionErrorMock.mockReset();
  busy = false;
  actionError = null;
});

describe('CreateTournamentModal', () => {
  it('is an accessible dialog and disables Create until a title is entered', () => {
    render(<CreateTournamentModal currentUserId="me" onClose={vi.fn()} />);
    const dialog = screen.getByRole('dialog', { name: 'Create tournament' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByRole('button', { name: 'Create' })).toBeDisabled();
  });

  it('submits with the entered title, defaults, and calls onClose on success', async () => {
    createMock.mockResolvedValue('new-tournament-id');
    const onClose = vi.fn();
    render(<CreateTournamentModal currentUserId="me" onClose={onClose} />);

    fireEvent.change(screen.getByPlaceholderText('Weekend Showdown'), { target: { value: 'My Room' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));

    expect(createMock).toHaveBeenCalledWith(
      { title: 'My Room', maxParticipants: 8, isPublic: true, modelHash: null, gamesPerPairing: 10, absenceTimeoutMinutes: 5 },
      'me',
    );
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('sends the chosen series length and absence timeout, and previews the games', async () => {
    createMock.mockResolvedValue('id');
    render(<CreateTournamentModal currentUserId="me" onClose={vi.fn()} />);
    fireEvent.change(screen.getByPlaceholderText('Weekend Showdown'), { target: { value: 'Series' } });
    fireEvent.change(screen.getByLabelText(/Games per pairing/), { target: { value: '20' } });
    fireEvent.change(screen.getByLabelText(/Absence timeout/), { target: { value: '1' } });

    // 8 participants, 20 games per pairing: 20 * 8 * 7 / 2 games, 70 per device.
    expect(screen.getByTestId('series-preview')).toHaveTextContent('up to 560 games, 70 on each device');
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(createMock).toHaveBeenCalledWith(expect.objectContaining({ gamesPerPairing: 20, absenceTimeoutMinutes: 1 }), 'me');
  });

  it('cannot submit a series shorter than 10 games or an invalid timeout', () => {
    render(<CreateTournamentModal currentUserId="me" onClose={vi.fn()} />);
    fireEvent.change(screen.getByPlaceholderText('Weekend Showdown'), { target: { value: 'Series' } });
    fireEvent.change(screen.getByLabelText(/Games per pairing/), { target: { value: '9' } });
    expect(screen.getByText(/from 10 to 100/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create' })).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/Games per pairing/), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText(/Absence timeout/), { target: { value: '0' } });
    expect(screen.getByRole('button', { name: 'Create' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(createMock).not.toHaveBeenCalled();
  });

  it('re-enables Create after a failed attempt and is not locked by the store busy flag', async () => {
    busy = true;
    createMock.mockResolvedValue(null);
    const onClose = vi.fn();
    render(<CreateTournamentModal currentUserId="me" onClose={onClose} />);

    fireEvent.change(screen.getByPlaceholderText('Weekend Showdown'), { target: { value: 'My Room' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(screen.getByRole('button', { name: 'Creating...' })).toBeDisabled();

    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Create' })).toBeEnabled());
    expect(onClose).not.toHaveBeenCalled();
  });

  it('shows the action error from the store', () => {
    actionError = 'This tournament is full.';
    render(<CreateTournamentModal currentUserId="me" onClose={vi.fn()} />);
    expect(screen.getByRole('alert')).toHaveTextContent('This tournament is full.');
  });

  it('closes on Escape', () => {
    const onClose = vi.fn();
    render(<CreateTournamentModal currentUserId="me" onClose={onClose} />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});
