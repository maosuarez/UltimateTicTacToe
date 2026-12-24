import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveMatchStore } from '@/stores/liveMatch.store';
import { useUserStore } from '@/stores/userStore';
import { Dialog, Icon } from '@/components/ui';
import { continueActiveMatch } from '@/hooks/useActiveMatchGuard';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';

interface LiveMatchNoticeProps {
  /** The match is on this device now. */
  onContinued: () => void;
}

/** The account is playing on another device: says so on every screen, and again when trying to start another match. */
export function LiveMatchNotice({ onContinued }: LiveMatchNoticeProps): React.ReactElement | null {
  const { t } = useTranslation();
  const { elsewhere, asking, closeDialog } = useLiveMatchStore();
  const myUserId = useUserStore((s) => s.session?.userId);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<ErrorKey | null>(null);
  if (elsewhere === null) return null;

  const rival = elsewhere.playerXId === myUserId ? elsewhere.playerOName : elsewhere.playerXName;
  const continueHere = async (): Promise<void> => {
    if (opening) return;
    setOpening(true);
    setError(null);
    try {
      if (await continueActiveMatch()) onContinued();
    } catch (err) {
      console.warn('[liveMatch] could not continue here:', err);
      setError(errorKeyOf(err));
    }
    setOpening(false);
  };

  const failure = error !== null && <div role="alert" style={{ color: 'var(--danger-text)', fontSize: 12.5 }}>{t(error)}</div>;
  return (
    <>
      <div role="status" data-testid="live-match" className="live-match">
        <Icon name="play" size={16} style={{ color: 'var(--blue-text)', flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 13.5 }}>{t('liveMatch.title')}</div>
          <div className="t-cap">{t('liveMatch.body', { name: rival })}</div>
          {!asking && failure}
        </div>
        <button className="btn sm primary" disabled={opening} onClick={() => void continueHere()}>{t('liveMatch.continue')}</button>
      </div>
      {asking && (
        <Dialog over="window" labelledBy="live-match-title" describedBy="live-match-body" onClose={closeDialog} width="400px" style={{ textAlign: 'center' }}>
          <h2 id="live-match-title" style={{ margin: 0, fontWeight: 700, fontSize: 16 }}>{t('liveMatch.blockedTitle')}</h2>
          <div id="live-match-body" className="t-cap" style={{ lineHeight: 1.5 }}>{t('liveMatch.blockedBody', { name: rival })}</div>
          {failure}
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn ghost" style={{ flex: 1 }} onClick={closeDialog}>{t('common.cancel')}</button>
            <button className="btn primary" style={{ flex: 1 }} disabled={opening} onClick={() => void continueHere()}>{t('liveMatch.continue')}</button>
          </div>
        </Dialog>
      )}
    </>
  );
}
