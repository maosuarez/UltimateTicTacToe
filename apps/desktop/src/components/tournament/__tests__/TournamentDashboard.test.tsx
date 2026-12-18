// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';
import { EMPTY_ENGINE_METRICS } from '@/utils/tournamentMetrics';

const cancel = vi.fn(async () => undefined);
vi.mock('@/hooks/useTournamentRun', () => ({
  useTournamentRun: () => ({
    status: 'running', completed: 3, total: 30, matches: [], standings: [], summary: null, followedMatchId: null,
    labels: { a: 'Alpha' }, followMatch: vi.fn(), cancelling: false, cancel: () => cancel(), reset: vi.fn(),
  }),
}));
const useTournamentMetrics = vi.fn((_kind: string) => ({ device: [], remote: {}, engine: EMPTY_ENGINE_METRICS, deviceAvailable: true, deviceError: null }));
vi.mock('@/hooks/useTournamentMetrics', () => ({ useTournamentMetrics: (kind: string) => useTournamentMetrics(kind) }));
vi.mock('../FastForwardPanel', () => ({ FastForwardPanel: () => <div /> }));

import { TournamentDashboard } from '../TournamentDashboard';

afterEach(cleanup);

describe('TournamentDashboard', () => {
  it('samples local metrics and toggles the View info panel', () => {
    render(<TournamentDashboard blueColor="#00f" redColor="#f00" />);
    expect(useTournamentMetrics).toHaveBeenCalledWith('local');
    expect(screen.queryByRole('region', { name: 'Tournament info' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'View info' }));
    expect(screen.getByRole('region', { name: 'Tournament info' })).toBeInTheDocument();
    expect(screen.getByTestId('device-local')).toHaveTextContent('This device');

    fireEvent.click(screen.getByRole('button', { name: 'View info' }));
    expect(screen.queryByRole('region', { name: 'Tournament info' })).toBeNull();
  });

  it('cancels the run only after confirming', () => {
    render(<TournamentDashboard blueColor="#00f" redColor="#f00" />);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel tournament' }));
    fireEvent.click(screen.getByRole('button', { name: 'No' }));
    expect(cancel).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel tournament' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, cancel' }));
    expect(cancel).toHaveBeenCalledTimes(1);
  });
});
