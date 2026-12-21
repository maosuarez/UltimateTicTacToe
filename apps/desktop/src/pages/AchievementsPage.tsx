import React from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, ProgressBar, LoadFailed } from '../components/ui';
import type { ScreenName } from '@ultimate-tricki/types';
import { useAchievements } from '@/hooks/useAchievements';
import type { AchievementWithStatus } from '@/types/achievement.types';
import type { TFunction } from 'i18next';
import { useFormat } from '@/hooks/useFormat';

interface ViewAchievementsProps {
  navigate: (screen: ScreenName) => void;
  blueColor: string;
  redColor: string;
}

function formatUnlockedAt(iso: string, t: TFunction, formatDate: (iso: string) => string): string {
  const date = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return t('achievements.time.today');
  if (diffDays === 1) return t('achievements.time.yesterday');
  if (diffDays < 7) return t('achievements.time.daysAgo', { count: diffDays });
  if (diffDays < 14) return t('achievements.time.weekAgo');
  if (diffDays < 30) return t('achievements.time.weeksAgo', { count: Math.floor(diffDays / 7) });
  return formatDate(iso);
}

interface AchievementCardProps {
  achievement: AchievementWithStatus;
}

function AchievementCard({ achievement: a }: AchievementCardProps): React.ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  const name = t(`achievements.items.${a.id}.name`, { defaultValue: a.name });
  const description = t(`achievements.items.${a.id}.description`, { defaultValue: a.description });

  return (
    <div className="card" style={{
      padding: 18,
      border: a.unlocked ? '1px solid var(--border-hi)' : '1px solid var(--border)',
      background: a.unlocked
        ? 'linear-gradient(135deg, rgba(34,197,94,.06), var(--surface))'
        : 'var(--surface)',
    }}>
      <div className="row" style={{ alignItems: 'flex-start', gap: 14 }}>
        <div aria-hidden="true" style={{ fontSize: 40, lineHeight: 1, opacity: a.unlocked ? 1 : 0.5 }}>{a.emoji}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 3 }}>{name}</div>
          <div className="t-cap" style={{ marginBottom: 8, color: 'var(--text-3)' }}>{description}</div>
          {a.unlocked
            ? <span className="chip green" style={{ fontSize: 11 }}><Icon name="check" size={10}/> {t('achievements.unlockedChip')}</span>
            : <span className="chip" style={{ fontSize: 11 }}><Icon name="lock" size={10}/> {t('achievements.lockedChip')}</span>
          }
          {a.unlocked && a.unlockedAt && (
            <div className="t-cap" style={{ marginTop: 5, color: 'var(--text-3)', fontSize: 10 }}>
              {formatUnlockedAt(a.unlockedAt, t, (iso) => format.date(iso))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function ViewAchievements({ navigate, blueColor: _blueColor, redColor: _redColor }: ViewAchievementsProps): React.ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  const { achievements, unlocked, total, progress, loading, error, retry } = useAchievements();

  return (
    <div className="fade-in" style={{ padding: 28, overflow: 'auto', height: '100%' }}>
      {/* Header */}
      <div className="row" style={{ marginBottom: 20, alignItems: 'flex-start' }}>
        <div>
          <button className="btn ghost sm" onClick={() => navigate('home')} style={{ marginBottom: 10 }}>
            <Icon name="arrow-l" size={14}/> {t('achievements.backToHome')}
          </button>
          <h1 className="t-h1" style={{ marginBottom: 6 }}>{t('achievements.title')}</h1>
          <div className="row" style={{ gap: 8 }}>
            <span className="chip green"><Icon name="trophy" size={11}/> {t('achievements.unlockedCount', { unlocked, total })}</span>
          </div>
        </div>
      </div>

      {/* Progress bar */}
      <div className="card" style={{ padding: 16, marginBottom: 20 }}>
        <div className="row" style={{ marginBottom: 8 }}>
          <span style={{ fontSize: 13, color: 'var(--text-2)' }}>{t('achievements.totalProgress')}</span>
          <div className="spacer"/>
          <span className="t-mono" style={{ fontSize: 12, color: 'var(--text-3)' }}>
            {format.percent(progress / 100)}
          </span>
        </div>
        <ProgressBar value={progress} color="var(--green)" label={t('achievements.totalProgress')} />
      </div>

      {/* Loading / error states */}
      {loading && (
        <div className="t-cap" style={{ textAlign: 'center', padding: 32 }}>{t('achievements.loading')}</div>
      )}
      {error && !loading && <LoadFailed error={error} onRetry={retry} />}

      {/* Grid */}
      {!loading && !error && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          {achievements.map((a) => (
            <AchievementCard key={a.id} achievement={a} />
          ))}
        </div>
      )}
    </div>
  );
}
