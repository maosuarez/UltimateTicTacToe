'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { AchievementWithStatus } from '@/types/achievement.types';
import { Icon, ProgressBar } from '@/components/ui';
import { useAchievements } from '@/hooks/useAchievements';
import { useAuthSession } from '@/hooks/useAuthSession';

/**
 * Resolves an achievement's name/description through the shared locale
 * dictionary (`achievements.items.<id>.*`), falling back to the raw
 * `public.achievements` database value (Spanish seed data) for any id not
 * yet localized.
 */
function localizeAchievement(a: AchievementWithStatus, t: TFunction): { name: string; description: string } {
  return {
    name: t(`achievements.items.${a.id}.name`, { defaultValue: a.name }),
    description: t(`achievements.items.${a.id}.description`, { defaultValue: a.description }),
  };
}

function formatUnlockedAt(iso: string, t: TFunction): string {
  const date = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return t('achievements.time.today');
  if (diffDays === 1) return t('achievements.time.yesterday');
  if (diffDays < 7) return t('achievements.time.daysAgo', { count: diffDays });
  if (diffDays < 14) return t('achievements.time.weekAgo');
  if (diffDays < 30) return t('achievements.time.weeksAgo', { count: Math.floor(diffDays / 7) });
  return date.toLocaleDateString('en-US');
}

function AchievementCard({ achievement: a }: { achievement: AchievementWithStatus }): React.ReactElement {
  const { t } = useTranslation();
  const { name, description } = localizeAchievement(a, t);
  return (
    <div className="card" style={{
      padding: 'calc(var(--density-pad) + 6px)',
      border: a.unlocked ? '1px solid var(--border-hi)' : '1px solid var(--border)',
      background: a.unlocked
        ? 'linear-gradient(135deg, rgba(34,197,94,.06), var(--surface))'
        : 'var(--surface)',
    }}>
      <div className="row" style={{ alignItems: 'flex-start', gap: 14 }}>
        <div style={{ fontSize: 40, lineHeight: 1, opacity: a.unlocked ? 1 : 0.5, filter: a.unlocked ? undefined : 'grayscale(1)' }}>{a.emoji}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 3, color: a.unlocked ? 'var(--text)' : 'var(--text-2)' }}>{name}</div>
          <div className="t-cap" style={{ marginBottom: 8, color: 'var(--text-3)' }}>{description}</div>
          {a.unlocked
            ? <span className="chip green" style={{ fontSize: 11 }}><Icon name="check" size={10} /> {t('achievements.unlockedChip')}</span>
            : <span className="chip" style={{ fontSize: 11 }}><Icon name="lock" size={10} /> {t('achievements.lockedChip')}</span>}
          {a.unlocked && a.unlockedAt && (
            <div className="t-cap" style={{ marginTop: 5, color: 'var(--text-3)', fontSize: 10 }}>
              {formatUnlockedAt(a.unlockedAt, t)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AchievementsPage(): React.ReactElement {
  const { t } = useTranslation();
  const { session, configured } = useAuthSession();
  const { achievements, unlocked, total, progress, loading, error } = useAchievements();

  if (configured && !session) {
    return (
      <main className="page">
        <h1 className="t-h1">{t('achievements.title')}</h1>
        <p className="t-body" style={{ color: 'var(--text-2)' }}>{t('achievements.signInToTrack')}</p>
        <Link href="/account" className="btn primary" style={{ textDecoration: 'none' }}>{t('auth.signIn')}</Link>
      </main>
    );
  }

  return (
    <div className="fade-in page-pad" style={{ maxWidth: 960, margin: '0 auto' }}>
      <div className="row" style={{ marginBottom: 20, alignItems: 'flex-start' }}>
        <div>
          <Link href="/" className="btn ghost sm" style={{ marginBottom: 10 }}>
            <Icon name="arrow-l" size={14} /> {t('achievements.backToHome')}
          </Link>
          <h1 className="t-h1" style={{ marginBottom: 6 }}>{t('achievements.title')}</h1>
          <div className="row" style={{ gap: 8 }}>
            <span className="chip green"><Icon name="trophy" size={11} /> {t('achievements.unlockedCount', { unlocked, total })}</span>
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 'calc(var(--density-pad) + 4px)', marginBottom: 20 }}>
        <div className="row" style={{ marginBottom: 8 }}>
          <span style={{ fontSize: 13, color: 'var(--text-2)' }}>{t('achievements.totalProgress')}</span>
          <div className="spacer" />
          <span className="t-mono" style={{ fontSize: 12, color: 'var(--text-3)' }}>{progress}%</span>
        </div>
        <ProgressBar value={progress} color="var(--green)" />
      </div>

      {loading && <div className="t-cap" style={{ textAlign: 'center', padding: 32 }}>{t('achievements.loading')}</div>}
      {error && !loading && (
        <div className="t-cap" style={{ textAlign: 'center', padding: 32, color: 'var(--red-text)' }}>
          {t('achievements.errorLoading', { error })}
        </div>
      )}

      {!loading && !error && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
          {achievements.map((a) => (
            <AchievementCard key={a.id} achievement={a} />
          ))}
        </div>
      )}
    </div>
  );
}
