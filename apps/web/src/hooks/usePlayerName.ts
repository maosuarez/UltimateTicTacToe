'use client';

import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useUserStore } from '@/stores/userStore';

export type NameStatus = 'ready' | 'loading' | 'failed';

export interface PlayerIdentity {
  /** Username, or a neutral localized placeholder while it is unknown. Never derived from the email. */
  name: string;
  /** Signed-in accounts are `ready` only once the profile username is known; guests always are. */
  status: NameStatus;
  retry: () => void;
}

export function usePlayerIdentity(): PlayerIdentity {
  const { t } = useTranslation();
  const { session, isGuest } = useAuthSession();
  const username = useUserStore((s) => s.username);
  const usernameFailed = useUserStore((s) => s.usernameFailed);
  const loadUsername = useUserStore((s) => s.loadUsername);
  const userId = session?.userId;

  useEffect(() => {
    if (userId && !username) void loadUsername();
  }, [userId, username, loadUsername]);

  const known = username?.trim();
  const placeholder = session && !isGuest ? t('auth.player') : t('auth.guest');
  const status: NameStatus = known || isGuest || !session ? 'ready' : usernameFailed ? 'failed' : 'loading';
  return { name: known || placeholder, status, retry: () => void loadUsername() };
}

/** Display name of the current player: the profile username, else a localized placeholder. Never empty. */
export function usePlayerName(): string {
  return usePlayerIdentity().name;
}
