// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import '@/services/i18n';
import type { TournamentMetricsView } from '@/hooks/useTournamentMetrics';
import { Sparkline } from '@/components/charts/Sparkline';
import { EMPTY_ENGINE_METRICS, recordGame, recordMove, recordTimedOutMoves } from '@/utils/tournamentMetrics';
import type { MetricsPoint } from '@/utils/tournamentMetrics';
import { TournamentInfoPanel } from '../TournamentInfoPanel';

const point = (cpuPercent: number, sampledAt: number): MetricsPoint => ({
  cpuPercent, memUsedBytes: 4 * 1024 ** 3, memTotalBytes: 16 * 1024 ** 3, avgMoveMs: 12, gamesPerMinute: 3, sampledAt,
});
let engine = recordMove(EMPTY_ENGINE_METRICS, 'a', 10, 0);
engine = recordMove(engine, 'b', 30, 0);
engine = recordGame(engine, ['a', 'b'], 4_000, 60_000);
const metrics = (overrides: Partial<TournamentMetricsView> = {}): TournamentMetricsView => ({
  device: [point(20, 58_000), point(40, 60_000)], remote: {}, engine, deviceAvailable: true, deviceError: null, ...overrides,
});
const names: Record<string, string> = { a: 'Alpha', b: 'Beta' };

afterEach(cleanup);

describe('TournamentInfoPanel', () => {
  it('charts CPU and RAM for every device with its latest values', () => {
    render(
      <TournamentInfoPanel
        metrics={metrics()}
        devices={[
          { id: 'p1', label: 'Hana (Alpha)', points: [point(20, 1), point(40, 2)] },
          { id: 'p2', label: 'Bob (Beta)', points: [point(90, 1)] },
        ]}
        agentName={(id) => names[id] ?? id}
        onClose={vi.fn()}
      />,
    );
    const hana = within(screen.getByTestId('device-p1'));
    expect(hana.getByText('CPU 40%')).toBeInTheDocument();
    expect(hana.getByText('RAM 4.0 GB / 16.0 GB')).toBeInTheDocument();
    expect(hana.getByRole('img', { name: 'Hana (Alpha) CPU usage' })).toBeInTheDocument();
    expect(hana.getByRole('img', { name: 'Hana (Alpha) memory usage' })).toBeInTheDocument();
    expect(within(screen.getByTestId('device-p2')).getByText('CPU 90%')).toBeInTheDocument();
  });

  it('shows engine metrics per agent and the device throughput', () => {
    render(<TournamentInfoPanel metrics={metrics()} devices={[]} agentName={(id) => names[id] ?? id} onClose={vi.fn()} />);
    const table = within(screen.getByRole('table', { name: 'Engine metrics per agent' }));
    expect(table.getByRole('row', { name: /Beta 30.0 ms 30.0 ms 4.0 s 1/ })).toBeInTheDocument();
    expect(table.getByRole('row', { name: /Alpha 10.0 ms 10.0 ms 4.0 s 1/ })).toBeInTheDocument();
    expect(screen.getByText(/1.0 games per minute/)).toBeInTheDocument();
    expect(screen.queryByTestId('timed-out-moves')).toBeNull();
  });

  it('names the agents whose moves were cut by the time limit', () => {
    const cut = metrics({ engine: recordTimedOutMoves(engine, 'b', 3) });
    render(<TournamentInfoPanel metrics={cut} devices={[]} agentName={(id) => names[id] ?? id} onClose={vi.fn()} />);
    expect(screen.getByTestId('timed-out-moves')).toHaveTextContent(/time limit.*Beta \(3\)$/);
  });

  it('shows the desktop-only notice in the web build', () => {
    render(
      <TournamentInfoPanel
        metrics={metrics({ deviceAvailable: false, device: [], engine: EMPTY_ENGINE_METRICS })}
        devices={[]}
        agentName={(id) => id}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Device metrics are only available in the desktop application.');
    expect(screen.getByText('No game played on this device yet.')).toBeInTheDocument();
  });

  it('closes', () => {
    const onClose = vi.fn();
    render(<TournamentInfoPanel metrics={metrics()} devices={[]} agentName={(id) => id} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close info' }));
    expect(onClose).toHaveBeenCalled();
  });
});

describe('Sparkline', () => {
  it('draws a line through the values on a fixed scale', () => {
    const { container } = render(<Sparkline label="CPU" values={[0, 50, 100]} min={0} max={100} width={104} height={36} />);
    expect(container.querySelector('polyline')?.getAttribute('points')).toBe('2.0,34.0 52.0,18.0 102.0,2.0');
  });

  it('draws a dot for a single value and nothing for none', () => {
    const { container, rerender } = render(<Sparkline label="CPU" values={[10]} />);
    expect(container.querySelector('circle')).not.toBeNull();
    rerender(<Sparkline label="CPU" values={[]} />);
    expect(container.querySelector('polyline, circle')).toBeNull();
  });
});
