import { useTranslation } from 'react-i18next';
import { challengeSpeed } from '@ultimate-tricki/game-core';

/** "Blitz · 5 min · rated" */
export function useChallengeLabel(): (baseSeconds: number) => string {
  const { t } = useTranslation();
  return (baseSeconds) => {
    const speed = challengeSpeed(baseSeconds);
    return [speed ? t(`challenge.speeds.${speed}`) : null, t('challenge.minutes', { count: Math.round(baseSeconds / 60) }), t('challenge.rated')].filter(Boolean).join(' · ');
  };
}
