'use client';

import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useUserStore } from '@/stores/userStore';

/** Display name of the current player: username, then email prefix, then a localized fallback. Never empty. */
export function usePlayerName(): string {
  const { t } = useTranslation();
  const { session, isGuest } = useAuthSession();
  const username = useUserStore((s) => s.username);
  const loadUsername = useUserStore((s) => s.loadUsername);
  const userId = session?.userId;

  useEffect(() => {
    if (userId && !username) void loadUsername();
  }, [userId, username, loadUsername]);

  const fallback = session && !isGuest ? t('auth.player') : t('auth.guest');
  return username?.trim() || session?.email?.split('@')[0]?.trim() || fallback;
}
