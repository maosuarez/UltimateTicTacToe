'use client';

import { useEffect } from 'react';
import { useAchievementNewsStore } from '@/stores/achievementNews.store';
import { useUserStore } from '@/stores/userStore';
import { supabaseService, isSupabaseConfigured } from '@/services/supabase.service';

/** Per account: learns what it already has, so that only later achievements are news, and tells the server its time zone. */
export function useAchievementNews(): void {
  const accountId = useUserStore((s) => (s.session && !s.session.isAnonymous ? s.session.userId : null));

  useEffect(() => {
    void useAchievementNewsStore.getState().check();
    if (accountId === null || !isSupabaseConfigured()) return;
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
    if (timeZone) void supabaseService.achievements.setMyTimezone(timeZone).catch((err: unknown) => console.warn('[achievements] time zone not stored:', err));
  }, [accountId]);
}
