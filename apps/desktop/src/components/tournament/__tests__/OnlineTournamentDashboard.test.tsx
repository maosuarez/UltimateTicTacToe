// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { OnlineTournament, OnlineTournamentParticipant } from '@ultimate-tricki/types';
import { EMPTY_ENGINE_METRICS } from '@/utils/tournamentMetrics';

const entry = (id: string, author: string): OnlineTournamentParticipant => ({
  participantId: id, tournamentId: 't', userId: `u-${id}`, modelHash: id, modelName: id.toUpperCase(),
  signedBy: { user_id: `u-${id}`, display_name: author }, wins: 0, losses: 0, draws: 0, registeredAt: '',
});
const participants = [entry('a', 'Hana'), entry('b', 'Bob')];
const tournament: OnlineTournament = {
  id: 't', title: 'Cup', hostId: 'u-a', maxParticipants: 4, isPublic: true, gamesPerPairing: 12, absenceTimeoutMinutes: 5,
  status: 'in_progress', championParticipantId: null, participantCount: 2, entrantUserIds: [], createdAt: '',
  startedAt: '2026-09-22T10:00:00Z', completedAt: null,
};
vi.mock('@/hooks/useOnlineTournament', () => ({
  useOnlineTournament: () => ({
    tournament, participants, matches: [], standings: [], runnerStatus: 'running', runnerError: null, actionError: null,
    busy: false, myUserId: 'u-a', isHost: true, myParticipant: participants[0], totalGames: 12,
    startTournament: vi.fn(), cancelTournament: vi.fn(), close: vi.fn(), clearActionError: vi.fn(),
  }),
}));
const point = { cpuPercent: 55, memUsedBytes: 1, memTotalBytes: 2, avgMoveMs: 3, gamesPerMinute: 4, sampledAt: 5 };
vi.mock('@/hooks/useTournamentMetrics', () => ({
  useTournamentMetrics: () => ({
    device: [point], remote: { a: [point], b: [{ ...point, cpuPercent: 80 }] }, engine: EMPTY_ENGINE_METRICS,
    deviceAvailable: true, deviceError: null,
  }),
}));
vi.mock('../LiveMatchSpectator', () => ({ LiveMatchSpectator: () => <div /> }));
vi.mock('../TournamentHostConsole', () => ({ TournamentHostConsole: () => <div data-testid="host-console-stub" /> }));

import { OnlineTournamentDashboard } from '../OnlineTournamentDashboard';

afterEach(cleanup);

describe('OnlineTournamentDashboard', () => {
  it('shows the series progress and the host console', () => {
    render(<OnlineTournamentDashboard blueColor="#00f" redColor="#f00" />);
    expect(screen.getByText(/0 \/ 12 games played \(12 per pairing\)/)).toBeInTheDocument();
    expect(screen.getByTestId('host-console-stub')).toBeInTheDocument();
  });

  it('View info charts every participating device that published samples', () => {
    render(<OnlineTournamentDashboard blueColor="#00f" redColor="#f00" />);
    fireEvent.click(screen.getByRole('button', { name: 'View info' }));
    expect(screen.getByTestId('device-a')).toHaveTextContent('Hana (A)');
    expect(screen.getByTestId('device-b')).toHaveTextContent('CPU 80%');
    // This device's samples came back through the bus: not charted twice.
    expect(screen.queryByTestId('device-local')).toBeNull();
  });
});
