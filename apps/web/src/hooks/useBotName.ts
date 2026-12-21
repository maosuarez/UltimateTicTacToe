'use client';

import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { displayPlayerName } from '@/utils/playerName';

/** `displayPlayerName` bound to the language on screen; re-renders when it changes. */
export function useBotName(): (name: string) => string {
  const { t } = useTranslation();
  return useCallback((name: string) => displayPlayerName(name, t), [t]);
}
