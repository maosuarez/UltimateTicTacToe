import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { StandingRow } from '@/utils/tournamentLive';

export interface StandingsTableProps {
  standings: StandingRow[];
  labels: Record<string, string>;
}

/** Wins/losses/draws per model, most wins first. Rows come from ended matches only. */
export const StandingsTable: FC<StandingsTableProps> = ({ standings, labels }) => {
  const { t } = useTranslation();
  return (
  <div className="card">
    <table className="tournament-table" data-testid="standings">
      <thead>
        <tr><th>#</th><th>{t('tournament.table.model')}</th><th>{t('tournament.table.w')}</th><th>{t('tournament.table.l')}</th><th>{t('tournament.table.d')}</th></tr>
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
};
