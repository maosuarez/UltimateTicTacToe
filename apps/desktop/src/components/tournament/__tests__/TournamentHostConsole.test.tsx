// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { OnlineTournament, OnlineTournamentMatch, OnlineTournamentParticipant } from '@ultimate-tricki/types';
import '@/services/i18n';
import i18n from 'i18next';
import { useOnlineTournamentStore } from '@/stores/tournamentStore';
import { TournamentHostConsole } from '../TournamentHostConsole';

const MIN = 60_000;
const NOW = Date.parse('2026-09-22T12:00:00Z');
const entry = (id: string, userId: string, author: string): OnlineTournamentParticipant => ({
  participantId: id, tournamentId: 't', userId, modelHash: id, modelName: id.toUpperCase(),
  signedBy: { user_id: userId, display_name: author }, wins: 0, losses: 0, draws: 0, registeredAt: '',
});
const roster = [entry('a', 'host', 'Hana'), entry('b', 'u2', 'Bob'), entry('c', 'u3', 'Cleo')];
const tournament: OnlineTournament = {
  id: 't', title: 'Cup', hostId: 'host', maxParticipants: 4, isPublic: true, gamesPerPairing: 10, absenceTimeoutMinutes: 5,
  status: 'in_progress', championParticipantId: null, participantCount: 3, entrantUserIds: [], createdAt: '',
  startedAt: new Date(NOW - 10 * MIN).toISOString(), completedAt: null,
};
const at = (ms: number) => new Date(NOW + ms).toISOString();
const game = (x: string, o: string, gameIndex: number, reportedBy: string, createdAt: string): OnlineTournamentMatch => ({
  seed: null, budgetVersion: null, movesHash: null, verificationStatus: 'unverified', verifiedBy: null, verifiedAt: null, matchId: `${x}${o}${gameIndex}`, tournamentId: 't', playerXId: x, playerOId: o, gameIndex, winner: 'X', moveCount: 0,
  moveLog: [], reportedBy, createdAt,
});
const takeOver = vi.fn();
const resolveDispute = vi.fn();

beforeEach(async () => {
  await i18n.changeLanguage('en');
  vi.useFakeTimers({ now: NOW, toFake: ['Date', 'setInterval', 'clearInterval'] });
  useOnlineTournamentStore.setState({
    tournament, participants: roster, myUserId: 'host', adopted: [], resolving: [], takeOver, resolveDispute,
    // u2 reported 2 minutes ago (not absent); u3 never reported (absent since the start + 5 min).
    matches: [game('b', 'a', 1, 'u2', at(-3 * MIN)), game('b', 'c', 0, 'host', at(-2 * MIN)), game('b', 'a', 3, 'u2', at(-2 * MIN))],
    live: { 'b:a:5': { key: 'b:a:5', playerXId: 'b', playerOId: 'a', gameIndex: 5, moves: [], status: 'running', winner: null, updatedAt: NOW } },
  });
});
afterEach(() => {
  cleanup();
  takeOver.mockReset();
  vi.useRealTimers();
});

describe('TournamentHostConsole', () => {
  it('shows each participant\'s pending, running and done games with the executor', () => {
    render(<TournamentHostConsole />);
    const bob = within(screen.getByTestId('console-b'));
    expect(bob.getByText('3 done')).toBeInTheDocument();
    expect(bob.getByText('1 running')).toBeInTheDocument();
    expect(bob.getByText('6 pending')).toBeInTheDocument();
    expect(bob.getByText(/Game 2 vs A - B won - run by Bob/)).toBeInTheDocument();
    expect(bob.getByText(/Game 1 vs C - B won - run by Hana/)).toBeInTheDocument();
    expect(bob.getByText(/Last activity/)).toBeInTheDocument();
  });

  it('offers the takeover only for an absent participant, and runs it on click', () => {
    render(<TournamentHostConsole />);
    expect(within(screen.getByTestId('console-b')).queryByRole('button')).toBeNull();
    expect(within(screen.getByTestId('console-b')).getByText(/You can run their pending games from/)).toBeInTheDocument();
    expect(within(screen.getByTestId('console-a')).queryByRole('button')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Run pending games of Cleo' }));
    expect(takeOver).toHaveBeenCalledWith('u3');
  });

  it('shows the button once the timeout passes', () => {
    render(<TournamentHostConsole />);
    expect(screen.queryByRole('button', { name: 'Run pending games of Bob' })).toBeNull();
    act(() => vi.advanceTimersByTime(3 * MIN));
    expect(screen.getByRole('button', { name: 'Run pending games of Bob' })).toBeInTheDocument();
  });

  it('tells the host when an adopted participant runs on this device', () => {
    useOnlineTournamentStore.setState({ adopted: ['u3'] });
    render(<TournamentHostConsole />);
    expect(within(screen.getByTestId('console-c')).getByText(/Running their pending games on your device/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Run pending games of Cleo' })).toBeNull();
  });

  it('is read-only for other participants', () => {
    useOnlineTournamentStore.setState({ myUserId: 'u2' });
    render(<TournamentHostConsole />);
    expect(screen.getByText('Participants')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('renders nothing before the start', () => {
    useOnlineTournamentStore.setState({ tournament: { ...tournament, status: 'registering', startedAt: null } });
    const { container } = render(<TournamentHostConsole />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows a disputed game and lets only the host re-run it', () => {
    const disputed: OnlineTournamentMatch = {
      ...game('b', 'c', 0, 'u2', at(-2 * MIN)), seed: 1, budgetVersion: 1, verificationStatus: 'disputed', verifiedBy: 'u3', verifiedAt: at(-MIN),
    };
    useOnlineTournamentStore.setState({ matches: [disputed] });
    render(<TournamentHostConsole />);
    const panel = within(screen.getByTestId('disputed-games'));
    expect(panel.getByText(/B vs C, game 1, reported by Bob/)).toBeInTheDocument();
    fireEvent.click(panel.getByRole('button', { name: 'Re-run on this device' }));
    expect(resolveDispute).toHaveBeenCalledWith(disputed.matchId);

    act(() => useOnlineTournamentStore.setState({ resolving: [disputed.matchId] }));
    expect(panel.getByRole('button', { name: 'Re-running...' })).toBeDisabled();
    act(() => useOnlineTournamentStore.setState({ myUserId: 'u2' }));
    expect(panel.queryByRole('button')).toBeNull();
  });
});
