import { useTranslation } from 'react-i18next';
import type { OutgoingPhase } from '@ultimate-tricki/game-core';
import { Avatar } from '@/components/ui';
import { useChallengeStore } from '@/stores/challenge.store';
import { useChallengeLabel } from '@/hooks/useChallengeLabel';
import { useSecondsLeft } from '@/hooks/useSecondsLeft';

const OVER: Partial<Record<OutgoingPhase, string>> = {
  declined: 'challenge.declined', expired: 'challenge.expired', tooSoon: 'challenge.tooSoon', failed: 'challenge.failed',
};

/** From the challenge until the match: waiting for the friend, or entering the room they opened. */
export function ChallengeWaiting({ onLeave }: { onLeave: () => void }): React.ReactElement {
  const { t } = useTranslation();
  const label = useChallengeLabel();
  const outgoing = useChallengeStore((s) => s.outgoing);
  const seconds = useSecondsLeft(outgoing?.phase === 'waiting' ? outgoing.expiresAt : null);
  const over = outgoing ? OVER[outgoing.phase] : undefined;
  const waiting = outgoing !== null && outgoing.phase !== 'accepted' ? outgoing : null;
  return (
    <div className="fade-in" style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div className="card" style={{ padding: 32, textAlign: 'center', width: 'min(420px, 100%)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
        {waiting ? (
          <>
            <Avatar name={waiting.friend.name} userId={waiting.friend.id} avatarUrl={waiting.friend.avatarUrl} size={96} />
            <h1 className="t-h2" role={over ? 'alert' : undefined} style={{ marginTop: 12, overflowWrap: 'anywhere' }}>{t(over ?? 'challenge.waiting', { name: waiting.friend.name })}</h1>
            <div className="t-cap">{label(waiting.baseSeconds)}</div>
            {!over && <div className="t-cap">{waiting.phase === 'waiting' ? t('challenge.timeLeft', { count: seconds }) : t('challenge.sending')}</div>}
          </>
        ) : <h1 className="t-h2" role="status">{t('challenge.entering')}</h1>}
        <button className={`btn ${over ? 'primary' : 'ghost'}`} style={{ marginTop: 16 }} onClick={onLeave}>{t(over ? 'challenge.back' : 'common.cancel')}</button>
      </div>
    </div>
  );
}
