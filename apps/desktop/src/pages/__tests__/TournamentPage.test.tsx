// @vitest-environment jsdom
import '@/services/i18n';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { OnlineTournament } from '@ultimate-tricki/types';

vi.mock('@/components/tournament/OnlineTournamentLobby', () => ({
  OnlineTournamentLobby: () => <div data-testid="online-lobby-stub" />,
}));
vi.mock('@/components/tournament/OnlineTournamentDashboard', () => ({
  OnlineTournamentDashboard: () => <div data-testid="online-dashboard-stub" />,
}));
vi.mock('@/components/tournament/TournamentSetup', () => ({
  TournamentSetup: () => <div data-testid="local-setup-stub" />,
}));
vi.mock('@/components/tournament/TournamentDashboard', () => ({
  TournamentDashboard: () => <div data-testid="local-dashboard-stub" />,
}));
vi.mock('@/hooks/useCurrentUser', () => ({
  useCurrentUser: () => ({ session: { userId: 'user-1' } }),
}));
vi.mock('@/hooks/useTournamentSetup', () => ({
  useTournamentSetup: () => ({}),
}));

const runStateMock = vi.fn();
vi.mock('@/hooks/useTournamentRun', () => ({
  useTournamentRun: () => runStateMock(),
}));

let onlineTournament: OnlineTournament | null = null;
vi.mock('@/stores/tournamentStore', () => ({
  useOnlineTournamentStore: (selector: (s: { tournament: OnlineTournament | null }) => unknown) =>
    selector({ tournament: onlineTournament }),
}));

import { TournamentPage } from '../TournamentPage';

afterEach(() => {
  cleanup();
  runStateMock.mockReset();
  onlineTournament = null;
});

describe('TournamentPage tab navigation', () => {
  const renderPage = () => render(<TournamentPage navigate={vi.fn()} blueColor="#3b82f6" redColor="#ef4444" />);

  it('offers exactly two tabs and defaults to Online Tournaments showing the lobby', () => {
    runStateMock.mockReturnValue({ status: 'idle' });
    renderPage();
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Online Tournaments', 'Local Test Mode']);
    expect(screen.queryByRole('tab', { name: 'Tournament Dashboard' })).toBeNull();
    expect(screen.getByTestId('online-lobby-stub')).toBeTruthy();
  });

  it('shows the local setup in Local Test Mode while no local run exists', () => {
    runStateMock.mockReturnValue({ status: 'idle' });
    renderPage();
    fireEvent.click(screen.getByRole('tab', { name: 'Local Test Mode' }));
    expect(screen.getByTestId('local-setup-stub')).toBeTruthy();
    expect(screen.queryByTestId('local-dashboard-stub')).toBeNull();
  });

  it('shows the setup again after a failed run', () => {
    runStateMock.mockReturnValue({ status: 'error' });
    renderPage();
    fireEvent.click(screen.getByRole('tab', { name: 'Local Test Mode' }));
    expect(screen.getByTestId('local-setup-stub')).toBeTruthy();
  });

  it('follows a running local run into Local Test Mode, which shows its live view', () => {
    runStateMock.mockReturnValue({ status: 'running' });
    renderPage();
    expect(screen.getByRole('tab', { name: 'Local Test Mode' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('local-dashboard-stub')).toBeTruthy();
    expect(screen.queryByTestId('local-setup-stub')).toBeNull();
  });

  it('keeps the results of a finished local run inside Local Test Mode', () => {
    runStateMock.mockReturnValue({ status: 'finished' });
    renderPage();
    expect(screen.getByTestId('local-dashboard-stub')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Online Tournaments' }));
    expect(screen.getByTestId('online-lobby-stub')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Local Test Mode' }));
    expect(screen.getByTestId('local-dashboard-stub')).toBeTruthy();
  });

  it('shows the online dashboard instead of the lobby when a tournament is open', () => {
    onlineTournament = {
      id: 't1', title: 'Room', hostId: 'h', maxParticipants: 4, isPublic: true, gamesPerPairing: 10, absenceTimeoutMinutes: 5,
      status: 'registering', championParticipantId: null, participantCount: 1, entrantUserIds: [], createdAt: 't',
      startedAt: null, completedAt: null,
    };
    runStateMock.mockReturnValue({ status: 'idle' });
    renderPage();
    expect(screen.getByTestId('online-dashboard-stub')).toBeTruthy();
    expect(screen.queryByTestId('online-lobby-stub')).toBeNull();
  });
});
