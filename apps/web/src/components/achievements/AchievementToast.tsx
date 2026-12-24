'use client';

import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAchievementNewsStore } from '@/stores/achievementNews.store';
import { Icon } from '@/components/ui';

const SHOWN_MS = 9_000;

/** What the match just played earned; goes away by itself. */
export function AchievementToast({ onOpen }: { onOpen: () => void }): React.ReactElement {
  const { t } = useTranslation();
  const { earned, dismiss } = useAchievementNewsStore();

  useEffect(() => {
    if (earned.length === 0) return;
    const timer = setTimeout(dismiss, SHOWN_MS);
    return () => clearTimeout(timer);
  }, [earned, dismiss]);

  // Always there, so that a screen reader hears what appears in it.
  return (
    <div role="status" className="achievement-toast">
      {earned.length > 0 && (
        <div className="achievement-toast-card">
          <Icon name="trophy" size={22} style={{ color: 'var(--amber-text, var(--text))' }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="t-cap">{t('achievements.news', { count: earned.length })}</div>
            <div style={{ fontWeight: 700 }}>{earned.map((id) => t(`achievements.items.${id}.name`, { defaultValue: id })).join(', ')}</div>
          </div>
          <button className="btn sm" onClick={() => { dismiss(); onOpen(); }}>{t('achievements.see')}</button>
          <button className="btn icon ghost sm" aria-label={t('common.close')} onClick={dismiss}><Icon name="x" size={13} /></button>
        </div>
      )}
    </div>
  );
}
