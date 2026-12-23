import { useTranslation } from 'react-i18next';
import type { AchievementWithStatus } from '../types/achievement.types';

/** What to say of an achievement; a hidden one that is still locked keeps its secret. */
export function useAchievementText(): (a: AchievementWithStatus) => { secret: boolean; name: string; description: string } {
  const { t } = useTranslation();
  return (a) => {
    const secret = a.isHidden && !a.unlocked;
    if (secret) return { secret, name: t('achievements.hidden'), description: t('achievements.hiddenBody') };
    return {
      secret,
      name: t(`achievements.items.${a.id}.name`, { defaultValue: a.name }),
      description: t(`achievements.items.${a.id}.description`, { defaultValue: a.description }),
    };
  };
}
