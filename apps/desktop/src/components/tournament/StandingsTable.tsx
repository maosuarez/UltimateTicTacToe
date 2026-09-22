import type { FC } from 'react';
import type { StandingRow } from '@/utils/tournamentLive';

export interface StandingsTableProps {
  standings: StandingRow[];
  labels: Record<string, string>;
}

/** Wins/losses/draws per model, most wins first. Rows come from ended matches only. */
export const StandingsTable: FC<StandingsTableProps> = ({ standings, labels }) => (
  <div className="card">
    <table className="tournament-table" data-testid="standings">
      <thead>
        <tr><th>#</th><th>Model</th><th>W</th><th>L</th><th>D</th></tr>
      </thead>
      <tbody>
        {standings.map((row, i) => (
          <tr key={row.modelId}>
            <td className="muted">{i + 1}</td>
            <td>{labels[row.modelId] ?? row.name}</td>
            <td>{row.wins}</td>
            <td>{row.losses}</td>
            <td>{row.draws}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
