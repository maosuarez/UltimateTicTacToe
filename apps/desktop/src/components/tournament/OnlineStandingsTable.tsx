import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { OnlineStandingRow } from '@/utils/onlineTournamentSchedule';

export interface OnlineStandingsTableProps {
  standings: OnlineStandingRow[];
}

/** Roster and live standings for an online tournament, sorted by computeOnlineStandings. */
export const OnlineStandingsTable: FC<OnlineStandingsTableProps> = ({ standings }) => {
  const { t } = useTranslation();
  return (
    <div className="card">
      <table className="tournament-table" data-testid="online-standings">
        <thead>
          <tr>
            <th>#</th>
            <th>{t('tournament.table.agent')}</th>
            <th>{t('tournament.table.author')}</th>
            <th>{t('tournament.table.w')}</th>
            <th>{t('tournament.table.l')}</th>
            <th>{t('tournament.table.d')}</th>
            <th title={t('onlineVerification.columnHint')}>{t('onlineVerification.column')}</th>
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
              <td>
                {row.verified}/{row.played}
                {row.verified < row.played && <span className="chip amber" style={{ marginLeft: 6 }}>{t('onlineVerification.status.unverified')}</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
