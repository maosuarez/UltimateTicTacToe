'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { UserProfile } from '@/types/user.types';
import { useFriendsStore } from '@/stores/friends.store';
import { useUserStore } from '@/stores/userStore';
import { ChallengeButton } from '@/components/challenge/ChallengeButton';
import { Dialog, Icon } from '@/components/ui';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';

interface FriendActionsProps { profile: UserProfile; onChallenge: () => void }

/** What can be done with a friend from their profile: challenge them or stop being friends. */
export function FriendActions({ profile, onChallenge }: FriendActionsProps): React.ReactElement {
  const { t } = useTranslation();
  const status = useFriendsStore((s) => s.presence[profile.id] ?? null);
  const friendship = useFriendsStore((s) => s.friends.find((f) => f.profile.id === profile.id)?.friendship.id);
  const userId = useUserStore((s) => s.session?.userId);
  const [asking, setAsking] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<ErrorKey | null>(null);

  const remove = async (): Promise<void> => {
    if (friendship === undefined || userId === undefined) return;
    setRemoving(true);
    setError(null);
    try {
      await useFriendsStore.getState().removeFriend(friendship, userId);
    } catch (err) {
      console.error('[FriendActions] remove failed:', err);
      setError(errorKeyOf(err));
      setRemoving(false);
    }
  };

  return (
    <>
      <span className={`friend-status ${status ?? 'unknown'}`}>{t(`friends.status.${status ?? 'unknown'}`)}</span>
      <ChallengeButton friend={profile} status={status} onChallenge={onChallenge} className="btn primary" />
      <button type="button" className="btn ghost" onClick={() => setAsking(true)}>{t('friends.removeFriend')}</button>
      {asking && (
        <Dialog alert over="window" zIndex={120} width="400px" labelledBy="remove-friend" onClose={() => setAsking(false)}>
          <h2 id="remove-friend" className="t-h2">{t('friends.removeTitle', { name: profile.username })}</h2>
          <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>{t('friends.removeBody')}</p>
          {error && <p role="alert" className="t-cap" style={{ margin: 0, color: 'var(--danger-text)' }}>{t(error)}</p>}
          <div className="row">
            <button type="button" className="btn" style={{ flex: 1 }} onClick={() => setAsking(false)}>{t('common.cancel')}</button>
            <button type="button" className="btn danger" style={{ flex: 1 }} disabled={removing} onClick={() => void remove()}><Icon name="x" size={14} /> {t('friends.remove')}</button>
          </div>
        </Dialog>
      )}
    </>
  );
}
