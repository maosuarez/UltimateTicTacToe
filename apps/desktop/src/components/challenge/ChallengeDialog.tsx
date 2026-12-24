import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CHALLENGE_MINUTES, CHALLENGE_SPEEDS, type ChallengeSpeed } from '@ultimate-tricki/game-core';
import { Avatar, Dialog, Icon } from '@/components/ui';
import type { UserProfile } from '@/types/user.types';
import { useChallengeStore } from '@/stores/challenge.store';
import { useGameStore } from '@/stores/gameStore';

interface ChallengeDialogProps {
  friend: UserProfile;
  onClose: () => void;
  /** The challenge started: go where its room opens. */
  onChallenge: () => void;
}

/** Chooses the time and challenges a friend. */
export function ChallengeDialog({ friend, onClose, onChallenge }: ChallengeDialogProps): React.ReactElement {
  const { t } = useTranslation();
  const [speed, setSpeed] = useState<ChallengeSpeed>('blitz');
  const unfinished = useGameStore((s) => s.isActive && s.gameWinner === null);
  const name = friend.username;
  const send = (): void => {
    useChallengeStore.getState().challenge({ id: friend.id, name, avatarUrl: friend.avatarUrl }, CHALLENGE_MINUTES[speed] * 60);
    onChallenge();
  };
  return (
    <Dialog label={t('challenge.challengeName', { name })} onClose={onClose} over="window" zIndex={120} width="380px" style={{ padding: 24 }}>
      <div className="row" style={{ gap: 14 }}>
        <Avatar name={name} userId={friend.id} avatarUrl={friend.avatarUrl} size={56} />
        <div style={{ minWidth: 0 }}>
          <h2 className="t-h2 ellipsis">{t('challenge.challengeName', { name })}</h2>
          <div className="t-cap">{t('challenge.elo', { rating: friend.rating })} · {t('challenge.rated')}</div>
        </div>
      </div>
      <div role="radiogroup" aria-label={t('challenge.time')} style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
        {CHALLENGE_SPEEDS.map((s) => (
          <button
            key={s}
            role="radio"
            aria-checked={s === speed}
            onClick={() => setSpeed(s)}
            style={{
              padding: '12px 4px', borderRadius: 10, cursor: 'pointer', textAlign: 'center', color: 'var(--text)', font: 'inherit',
              background: s === speed ? 'var(--blue-dim)' : 'var(--surface-2)', border: `1px solid ${s === speed ? 'var(--blue)' : 'var(--border)'}`,
            }}
          >
            <div style={{ fontWeight: 700, fontSize: 17 }}>{t('challenge.minutes', { count: CHALLENGE_MINUTES[s] })}</div>
            <div className="t-cap">{t(`challenge.speeds.${s}`)}</div>
          </button>
        ))}
      </div>
      {unfinished && <div className="t-cap">{t('challenge.leavesMatch')}</div>}
      <div className="row" style={{ gap: 10 }}>
        <button className="btn ghost" style={{ flex: 1 }} onClick={onClose}>{t('common.cancel')}</button>
        <button className="btn primary" style={{ flex: 1 }} onClick={send}><Icon name="swords" size={14} /> {t('challenge.challenge')}</button>
      </div>
    </Dialog>
  );
}
