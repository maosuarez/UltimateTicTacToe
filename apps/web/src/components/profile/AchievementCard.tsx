'use client';

import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import type { AchievementProgress } from '@ultimate-tricki/game-core';
import { METALS, medalMetal } from '@ultimate-tricki/ui/medals';
import type { AchievementWithStatus } from '@/types/achievement.types';
import { ProgressBar } from '@/components/ui';
import { useFormat } from '@/hooks/useFormat';
import { Medal } from './Medal';

interface AchievementCardProps {
  item: AchievementWithStatus;
  /** How much is done, when that can be counted. */
  progress: AchievementProgress | null;
}

/** A medal with what it takes; a hidden one that is still locked keeps its secret. */
export function AchievementCard({ item, progress }: AchievementCardProps): ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  const { id, unlocked, unlockedAt } = item;
  const secret = item.isHidden && !unlocked;
  return (
    <li className="card medal-card" style={unlocked ? { borderColor: METALS[medalMetal(id, true)].face } : undefined}>
      <Medal id={id} unlocked={unlocked} secret={secret} size={72} />
      <span className="medal-name">{secret ? t('achievements.hidden') : t(`achievements.items.${id}.name`, { defaultValue: item.name })}</span>
      <span className="t-cap">{secret ? t('achievements.hiddenBody') : t(`achievements.items.${id}.description`, { defaultValue: item.description })}</span>
      {unlocked && <b className="t-cap" style={{ color: 'var(--green-text)' }}>{unlockedAt ? t('achievements.earnedOn', { date: format.date(unlockedAt) }) : t('achievements.earned')}</b>}
      {!unlocked && !secret && progress !== null && (
        <div className="medal-done">
          <ProgressBar value={(progress.done / progress.goal) * 100} label={t('achievements.progress', { done: progress.done, goal: progress.goal })} />
          <span aria-hidden="true">{progress.done} / {progress.goal}</span>
        </div>
      )}
      {!unlocked && !secret && progress === null && <span className="t-cap dim">{t('achievements.lockedChip')}</span>}
    </li>
  );
}
