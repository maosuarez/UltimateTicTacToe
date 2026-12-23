'use client';

// Ported from apps/desktop/src/pages/ProfilePage.tsx's ProfileBody — Next.js
// version drops the navigate()/blueColor/redColor props in favor of <Link>
// and the var(--blue)/var(--red) CSS custom properties.

import { useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Icon, AvatarPickerModal, Stat } from '@/components/ui';
import { useFormat } from '@/hooks/useFormat';
import { usePersonStatus } from '@/hooks/usePersonStatus';
import { useUserStore } from '@/stores/userStore';
import { ProfileAvatarButton } from './ProfileAvatarButton';
import type { UserProfile, UserStats } from '@/types/user.types';

interface ProfileBodyProps {
  profile: UserProfile;
  stats: UserStats | null;
  isSelf: boolean;
  friendRequestButton: React.ReactNode;
}

export function ProfileBody({ profile, stats, isSelf, friendRequestButton }: ProfileBodyProps): React.ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  const statusOf = usePersonStatus();
  const updateAvatarUrl = useUserStore((s) => s.updateAvatarUrl);
  const [pickerOpen, setPickerOpen] = useState(false);
  const displayName = profile.username;
  const ratingValue = String(profile.rating);
  const totalMatches = stats ? String(stats.totalMatches) : '—';
  const winrate = stats && stats.totalMatches > 0
    ? Math.round((stats.wins / stats.totalMatches) * 100)
    : 0;
  const winrateSub = stats
    ? t('profile.record', { wins: stats.wins, losses: stats.losses, draws: stats.draws })
    : t('profile.record', { wins: '—', losses: '—', draws: '—' });
  const streakValue = stats ? String(stats.winStreak) : '—';

  const joinedYear = profile.createdAt
    ? new Date(profile.createdAt).getFullYear()
    : null;

  return (
    <div className="fade-in" style={{ width: '100%', maxWidth: 900 }}>
      <div className="card" style={{
        padding: 0, overflow: 'hidden', marginBottom: 18,
        background: `radial-gradient(500px 200px at 10% 0%, rgba(59,130,246,.20), transparent 70%), var(--card)`,
      }}>
        <div className="wide-only" style={{ height: 80, background: 'linear-gradient(120deg, rgba(59,130,246,.18), rgba(139,92,246,.18))' }} />
        <div className="profile-head">
          <ProfileAvatarButton
            displayName={displayName}
            userId={profile.id}
            avatarUrl={profile.avatarUrl}
            status={statusOf(profile.id)}
            editable={isSelf}
            editLabel={t('profile.changeAvatar')}
            onEdit={() => setPickerOpen(true)}
          />
          <div style={{ paddingBottom: 6, minWidth: 0, overflowWrap: 'anywhere' }}>
            <div className="row wrap" style={{ gap: 8 }}>
              <h1 className="t-h1">{displayName}</h1>
              {profile.username ? <span className="chip blue">@{profile.username}</span> : null}
            </div>
            <div className="row" style={{ gap: 14, marginTop: 6, color: 'var(--text-2)', fontSize: 12 }}>
              {profile.countryCode && <span>{profile.countryCode}</span>}
              {joinedYear && (
                <>
                  {profile.countryCode && <span>·</span>}
                  <span>{t('profile.memberSince', { year: joinedYear })}</span>
                </>
              )}
            </div>
            {profile.bio && (
              <div style={{ marginTop: 6, fontSize: 12, color: 'var(--text-2)' }}>{profile.bio}</div>
            )}
          </div>
          <div className="row profile-actions" style={{ paddingBottom: 6, gap: 8 }}>
            {isSelf ? (
              <button className="btn wide-only" disabled title={t('profile.comingSoon')}>
                <Icon name="settings" size={14} /> {t('profile.editProfile')}
              </button>
            ) : (
              friendRequestButton
            )}
          </div>
        </div>
      </div>

      <div className="split" style={{ gap: 18 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="grid-4 profile-stats" style={{ gap: 12 }}>
            <Stat label="ELO" value={ratingValue} sub={t('home.stats.currentRating')} accent="var(--blue-text)" />
            <Stat label={t('profile.matches')} value={totalMatches} sub={t('profile.total')} />
            <Stat label={t('profile.winrate')} value={format.percent(winrate / 100)} sub={winrateSub} accent="var(--green-text)" />
            <Stat label={t('profile.streak')} value={streakValue} sub={t('profile.current')} accent="var(--amber-text)" />
          </div>

          <div className="card wide-only" style={{ padding: 20 }}>
            <div className="row" style={{ marginBottom: 14 }}>
              <div className="t-h3">{t('profile.ratingProgression')}</div>
              <div className="spacer" />
              <span className="chip amber" style={{ fontSize: 11 }}>{t('profile.comingSoon')}</span>
            </div>
            <div style={{ height: 120, display: 'grid', placeItems: 'center', color: 'var(--text-3)', fontSize: 13, borderRadius: 8, background: 'var(--surface-2)', border: '1px dashed var(--border)' }}>
              {t('profile.ratingSoon')}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card wide-only" style={{ padding: 18 }}>
            <div className="row" style={{ marginBottom: 14 }}>
              <div className="t-h3">{t('profile.playstyle')}</div>
              <div className="spacer" />
              <span className="chip amber" style={{ fontSize: 11 }}>{t('profile.comingSoon')}</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-3)', textAlign: 'center', padding: '16px 0' }}>
              {t('profile.playstyleSoon')}
            </div>
          </div>
          <div className="wide-only" style={{ textAlign: 'center' as const }}>
            <Link href="/" className="btn ghost sm" style={{ marginTop: 4 }}>
              <Icon name="arrow-l" size={13} /> {t('common.back')}
            </Link>
          </div>
        </div>
      </div>

      {isSelf && (
        <AvatarPickerModal
          isOpen={pickerOpen}
          userId={profile.id}
          avatarUrl={profile.avatarUrl}
          onClose={() => setPickerOpen(false)}
          onSave={(avatarUrl) => updateAvatarUrl(profile, avatarUrl)}
        />
      )}
    </div>
  );
}
