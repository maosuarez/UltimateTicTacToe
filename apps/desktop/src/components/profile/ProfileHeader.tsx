import React from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../ui';
import { ProfileAvatarButton } from './ProfileAvatarButton';
import type { UserProfile } from '@/types/user.types';

interface ProfileHeaderProps {
  profile: UserProfile;
  isSelf: boolean;
  friendRequestButton: React.ReactNode;
  avatarEditable: boolean;
  onEditAvatar: () => void;
}

export function ProfileHeader({ profile, isSelf, friendRequestButton, avatarEditable, onEditAvatar }: ProfileHeaderProps): React.ReactElement {
  const { t } = useTranslation();
  const displayName = profile.username;
  const joinedYear = profile.createdAt ? new Date(profile.createdAt).getFullYear() : null;

  return (
    <div className="card" style={{
      padding: 0, overflow: 'hidden', marginBottom: 18,
      background: `radial-gradient(500px 200px at 10% 0%, rgba(59,130,246,.20), transparent 70%), var(--card)`,
    }}>
      <div style={{ height: 80, background: 'linear-gradient(120deg, rgba(59,130,246,.18), rgba(139,92,246,.18))' }}/>
      <div style={{
        padding: '0 22px 20px',
        display: 'grid',
        gridTemplateColumns: 'auto 1fr auto',
        gap: 18,
        alignItems: 'flex-end',
        marginTop: -28,
      }}>
        <ProfileAvatarButton
          displayName={displayName}
          userId={profile.id}
          avatarUrl={profile.avatarUrl}
          editable={avatarEditable}
          editLabel={t('profile.changeAvatar')}
          onEdit={onEditAvatar}
        />
        <div style={{ paddingBottom: 6 }}>
          <div className="row" style={{ gap: 8 }}>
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
        <div className="row" style={{ paddingBottom: 6, gap: 8 }}>
          {isSelf ? (
            <button className="btn" disabled title={t('profile.comingSoon')}>
              <Icon name="settings" size={14}/> {t('profile.editProfile')}
            </button>
          ) : (
            friendRequestButton
          )}
        </div>
      </div>
    </div>
  );
}
