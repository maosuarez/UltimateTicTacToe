'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { UserProfile } from '@/types/user.types';
import type { FriendOnlineStatus } from '@/types/friends.types';
import { Icon } from '@/components/ui';
import { useMatchBusy } from '@/hooks/useMatchBusy';
import { ChallengeDialog } from './ChallengeDialog';

interface ChallengeButtonProps {
  friend: UserProfile;
  status: FriendOnlineStatus | null;
  /** The challenge started: go where its room opens. */
  onChallenge: () => void;
  /** Only the icon, for narrow lists. */
  iconOnly?: boolean;
  className?: string;
}

/** Challenges a friend. Only somebody online can answer, so otherwise it says why it is off. */
export function ChallengeButton({ friend, status, onChallenge, iconOnly = false, className = 'btn primary sm' }: ChallengeButtonProps): React.ReactElement {
  const { t } = useTranslation();
  const busy = useMatchBusy();
  const [open, setOpen] = useState(false);
  const name = t('challenge.challengeName', { name: friend.username });
  const reason = status !== 'online' ? t('challenge.onlyOnline') : busy ? t('challenge.busy') : undefined;
  return (
    <>
      <button type="button" className={className} disabled={reason !== undefined} title={reason ?? (iconOnly ? name : undefined)} aria-label={name} onClick={() => setOpen(true)}>
        <Icon name="swords" size={13} />{!iconOnly && ` ${t('challenge.challenge')}`}
      </button>
      {open && <ChallengeDialog friend={friend} onClose={() => setOpen(false)} onChallenge={() => { setOpen(false); onChallenge(); }} />}
    </>
  );
}
