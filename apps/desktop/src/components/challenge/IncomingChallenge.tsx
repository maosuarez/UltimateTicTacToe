import { useTranslation } from 'react-i18next';
import { Avatar } from '@/components/ui';
import { useChallengeStore } from '@/stores/challenge.store';
import { useGameStore } from '@/stores/gameStore';
import { useChallengeLabel } from '@/hooks/useChallengeLabel';
import { useMatchBusy } from '@/hooks/useMatchBusy';

interface IncomingChallengeProps {
  /** The screen on show has a match in progress. */
  inMatch: boolean;
  /** The room is ready to be joined. */
  onAccepted: () => void;
}

/** A friend asks for a match: over any screen, but never over a match or another room. */
export function IncomingChallenge({ inMatch, onAccepted }: IncomingChallengeProps): React.ReactElement | null {
  const { t } = useTranslation();
  const label = useChallengeLabel();
  const busy = useMatchBusy();
  const unfinished = useGameStore((s) => s.isActive && s.gameWinner === null);
  const { incoming, accepting, acceptError, accept, decline } = useChallengeStore();
  if (incoming === null || busy || inMatch) return null;

  const { from, rating, baseSeconds } = incoming;
  const gone = acceptError === 'gone';
  const answer = async (): Promise<void> => { if (await accept()) onAccepted(); };
  return (
    <div
      role="alertdialog"
      aria-label={t('challenge.from', { name: from.name })}
      className="fade-in"
      style={{
        position: 'fixed', top: 'calc(16px + env(safe-area-inset-top))', right: 16, zIndex: 120, width: 'min(360px, calc(100vw - 32px))',
        padding: 16, borderRadius: 16, background: 'var(--surface)', border: '1px solid var(--blue)', boxShadow: '0 16px 40px rgba(0,0,0,.45)',
        display: 'flex', flexDirection: 'column', gap: 14,
      }}
    >
      <div className="row" style={{ gap: 12 }} aria-live="assertive">
        <Avatar name={from.name} userId={from.id} avatarUrl={from.avatarUrl} size={48} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 16, overflowWrap: 'anywhere' }}>{t('challenge.from', { name: from.name })}</div>
          <div className="t-cap">{label(baseSeconds)}</div>
          <div className="t-cap">{t('challenge.elo', { rating })}</div>
        </div>
      </div>
      {unfinished && !acceptError && <div className="t-cap">{t('challenge.leavesMatch')}</div>}
      {acceptError && <div className="t-cap" role="alert" style={{ color: 'var(--danger-text)' }}>{t(gone ? 'challenge.gone' : 'challenge.acceptFailed')}</div>}
      <div className="row" style={{ gap: 10 }}>
        <button className="btn ghost" style={{ flex: 1 }} disabled={accepting} onClick={decline}>{t(gone ? 'common.close' : 'challenge.notNow')}</button>
        {!gone && <button className="btn primary" style={{ flex: 1 }} disabled={accepting} onClick={() => void answer()}>{t('challenge.accept')}</button>}
      </div>
    </div>
  );
}
