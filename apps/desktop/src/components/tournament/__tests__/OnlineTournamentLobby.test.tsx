// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { OnlineTournament } from '@ultimate-tricki/types';

const lobby: OnlineTournament[] = [
  {
    id: 't-open', title: 'Open Room', hostId: 'host-1', maxParticipants: 8, isPublic: true, gamesPerPairing: 10, absenceTimeoutMinutes: 5, status: 'registering',
    championParticipantId: null, participantCount: 3, entrantUserIds: [], createdAt: 't1', startedAt: null, completedAt: null,
  },
  {
    id: 't-running', title: 'Running Room', hostId: 'host-1', maxParticipants: 4, isPublic: true, gamesPerPairing: 10, absenceTimeoutMinutes: 5, status: 'in_progress',
    championParticipantId: null, participantCount: 4, entrantUserIds: [], createdAt: 't2', startedAt: 't2', completedAt: null,
  },
  {
    id: 't-done', title: 'Finished Room', hostId: 'host-1', maxParticipants: 2, isPublic: true, gamesPerPairing: 10, absenceTimeoutMinutes: 5, status: 'completed',
    championParticipantId: 'p1', participantCount: 2, entrantUserIds: [], createdAt: 't3', startedAt: 't3', completedAt: 't4',
  },
];

vi.mock('@/hooks/useOnlineLobby', () => ({
  useOnlineLobby: () => ({ lobby, status: 'ready', error: null, refresh: vi.fn() }),
}));
const openMock = vi.fn(() => Promise.resolve());
let actionError: string | null = null;
vi.mock('@/stores/tournamentStore', () => ({
  useOnlineTournamentStore: (selector: (s: { open: typeof openMock; actionError: string | null }) => unknown) =>
    selector({ open: openMock, actionError }),
}));

import { OnlineTournamentLobby } from '../OnlineTournamentLobby';

afterEach(() => cleanup());

describe('OnlineTournamentLobby', () => {
  it('renders every room with its status and n/max participant counter', () => {
    render(<OnlineTournamentLobby currentUserId="me" />);
    expect(screen.getByText('Open Room')).toBeTruthy();
    expect(screen.getByText('3/8')).toBeTruthy();
    expect(screen.getByText('Running Room')).toBeTruthy();
    expect(screen.getByText('4/4')).toBeTruthy();
    expect(screen.getByText('Finished Room')).toBeTruthy();
    expect(screen.getByText('2/2')).toBeTruthy();
  });

  it('filters the list by status', () => {
    render(<OnlineTournamentLobby currentUserId="me" />);
    fireEvent.click(screen.getByRole('tab', { name: 'Open' }));
    expect(screen.getByText('Open Room')).toBeTruthy();
    expect(screen.queryByText('Running Room')).toBeNull();
    expect(screen.queryByText('Finished Room')).toBeNull();
  });

  it('opens an existing tournament', () => {
    render(<OnlineTournamentLobby currentUserId="me" />);
    const openButtons = screen.getAllByRole('button', { name: 'View' });
    fireEvent.click(openButtons[0]);
    expect(openMock).toHaveBeenCalledWith('t-running', 'me');
  });

  it('offers Join on an open room, but not once the user already entered', () => {
    render(<OnlineTournamentLobby currentUserId="me" />);
    expect(screen.getByRole('button', { name: 'Join' })).toBeTruthy();
    cleanup();

    lobby[0].entrantUserIds = ['me'];
    try {
      render(<OnlineTournamentLobby currentUserId="me" />);
      expect(screen.queryByRole('button', { name: 'Join' })).toBeNull();
      expect(screen.getByText('Entered')).toBeTruthy();
    } finally {
      lobby[0].entrantUserIds = [];
    }
  });

  it('the host sees a prominent "Manage & start" action on their open room', () => {
    render(<OnlineTournamentLobby currentUserId="host-1" />);
    expect(screen.getAllByText('You host')).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: 'Manage & start' }));
    expect(openMock).toHaveBeenCalledWith('t-open', 'host-1');
  });

  it('other users enter an open room with "Enter room"', () => {
    render(<OnlineTournamentLobby currentUserId="me" />);
    expect(screen.getByRole('button', { name: 'Enter room' })).toBeTruthy();
    expect(screen.queryByText('You host')).toBeNull();
  });

  it('shows why a tournament could not be opened', () => {
    actionError = 'This tournament no longer exists or is private.';
    try {
      render(<OnlineTournamentLobby currentUserId="me" />);
      expect(screen.getByRole('alert')).toHaveTextContent('Could not open the tournament: This tournament no longer exists');
    } finally {
      actionError = null;
    }
  });

  it('disables acting on tournaments when signed out', () => {
    render(<OnlineTournamentLobby currentUserId={null} />);
    expect(screen.getByText(/Sign in to create, join, or spectate/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Create Tournament/i })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Join' })).toBeNull();
  });
});
