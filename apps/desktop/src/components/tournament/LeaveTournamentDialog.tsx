import { useEffect, type FC } from 'react';
import { useTranslation } from 'react-i18next';

export interface LeaveTournamentDialogProps {
  onStay: () => void;
  onKeepRunning: () => void;
  onCancelTournament: () => void;
}

/** Asked when leaving the tournament view during a local run, which keeps the CPU busy. */
export const LeaveTournamentDialog: FC<LeaveTournamentDialogProps> = ({ onStay, onKeepRunning, onCancelTournament }) => {
  const { t } = useTranslation();

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onStay(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onStay]);

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'var(--overlay)', backdropFilter: 'blur(8px)',
      }}
      onClick={onStay}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="leave-tournament-title"
        aria-describedby="leave-tournament-body"
        style={{
          width: 'min(90vw, 480px)', background: 'var(--surface)', border: '1px solid var(--border)',
          boxShadow: 'var(--shadow-lg)', borderRadius: 16, padding: 28,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div id="leave-tournament-title" className="t-h2">{t('tournamentCancel.leaveTitle')}</div>
        <p id="leave-tournament-body" style={{ fontSize: 13.5, lineHeight: 1.6, margin: '12px 0 20px' }}>
          {t('tournamentCancel.leaveBody')}
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end' }}>
          <button className="btn ghost" onClick={onStay}>{t('tournamentCancel.stay')}</button>
          <button className="btn danger" onClick={onCancelTournament}>{t('tournamentCancel.cancel')}</button>
          <button className="btn primary" autoFocus onClick={onKeepRunning}>{t('tournamentCancel.keepRunning')}</button>
        </div>
      </div>
    </div>
  );
};
