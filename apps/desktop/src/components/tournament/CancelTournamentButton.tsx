import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';

export interface CancelTournamentButtonProps {
  cancelling: boolean;
  onCancel: () => Promise<void>;
}

/** Stops the local run, after an inline confirmation. */
export const CancelTournamentButton: FC<CancelTournamentButtonProps> = ({ cancelling, onCancel }) => {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);

  if (cancelling || !confirming) {
    return (
      <button type="button" className="btn ghost" disabled={cancelling} onClick={() => setConfirming(true)}>
        {t(cancelling ? 'tournamentCancel.cancelling' : 'tournamentCancel.cancel')}
      </button>
    );
  }
  return (
    <span className="row" style={{ gap: 6 }}>
      <span className="t-cap muted">{t('tournamentCancel.confirm')}</span>
      <button type="button" className="btn danger sm" onClick={() => { setConfirming(false); void onCancel(); }}>
        {t('tournamentCancel.yes')}
      </button>
      <button type="button" className="btn ghost sm" autoFocus onClick={() => setConfirming(false)}>
        {t('tournamentCancel.no')}
      </button>
    </span>
  );
};
