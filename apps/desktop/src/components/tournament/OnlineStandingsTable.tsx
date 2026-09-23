import type { FC } from 'react';
import type { OnlineStandingRow } from '@/utils/onlineTournamentSchedule';

export interface OnlineStandingsTableProps {
  standings: OnlineStandingRow[];
}

/** Roster and live standings for an online tournament, sorted by computeOnlineStandings. */
export const OnlineStandingsTable: FC<OnlineStandingsTableProps> = ({ standings }) => (
  <div className="card">
    <table className="tournament-table" data-testid="online-standings">
      <thead>
        <tr>
          <th>#</th>
          <th>Agent</th>
          <th>Author</th>
          <th>W</th>
          <th>L</th>
          <th>D</th>
        </tr>
      </thead>
      <tbody>
        {standings.map((row, i) => (
          <tr key={row.participantId}>
            <td className="muted">{i + 1}</td>
            <td>{row.modelName}</td>
            <td className="muted">{row.authorName}</td>
            <td>{row.wins}</td>
            <td>{row.losses}</td>
            <td>{row.draws}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
