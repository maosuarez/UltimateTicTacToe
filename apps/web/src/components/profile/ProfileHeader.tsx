'use client';

import React from 'react';
import { useTranslation } from 'react-i18next';
import { usePersonStatus } from '@/hooks/usePersonStatus';
import { ProfileAvatarButton } from './ProfileAvatarButton';
import type { UserProfile } from '@/types/user.types';

interface ProfileHeaderProps {
  profile: UserProfile;
  actions: React.ReactNode;
  /** Only on one's own profile. */
  onEditAvatar?: () => void;
}

export function ProfileHeader({ profile, actions, onEditAvatar }: ProfileHeaderProps): React.ReactElement {
  const { t } = useTranslation();
  const statusOf = usePersonStatus();
  const displayName = profile.username;
  const joinedYear = profile.createdAt ? new Date(profile.createdAt).getFullYear() : null;

  return (
    <div className="card" style={{
      padding: 0, overflow: 'hidden', margin: '10px 0 16px',
      background: `radial-gradient(500px 200px at 10% 0%, rgba(59,130,246,.20), transparent 70%), var(--card)`,
    }}>
      <div className="wide-only" style={{ height: 80, background: 'linear-gradient(120deg, rgba(59,130,246,.18), rgba(139,92,246,.18))' }}/>
      <div className="profile-head">
        <ProfileAvatarButton
          displayName={displayName}
          userId={profile.id}
          avatarUrl={profile.avatarUrl}
          status={statusOf(profile.id)}
          editable={onEditAvatar !== undefined}
          editLabel={t('profile.changeAvatar')}
          onEdit={() => onEditAvatar?.()}
        />
        <div style={{ paddingBottom: 6, minWidth: 0, overflowWrap: 'anywhere' }}>
          <div className="row" style={{ gap: 8 }}>
            <h1 className="t-h1">{displayName}</h1>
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
        <div className="row wrap profile-actions" style={{ paddingBottom: 6, gap: 8 }}>
          {actions}
        </div>
      </div>
    </div>
  );
}
