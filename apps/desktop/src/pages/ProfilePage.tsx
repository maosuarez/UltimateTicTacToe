import React from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, AvatarPickerModal } from '../components/ui';
import { ProfileStats } from '../components/profile/ProfileStats';
import { ProfileLoadState } from '../components/profile/ProfileLoadState';
import { ProfileHeader } from '../components/profile/ProfileHeader';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { usePublicProfile } from '@/hooks/usePublicProfile';
import { useUserStore } from '@/stores/userStore';
import type { ScreenName } from '@ultimate-tricki/types';
import type { UserProfile, UserStats } from '@/types/user.types';
import type { ErrorKey } from '@/utils/errorMessage';

interface ViewProfileProps {
  navigate: (screen: ScreenName) => void;
  blueColor: string;
  redColor: string;
  userId?: string;
}

interface ProfileBodyProps {
  profile: UserProfile;
  stats: UserStats | null;
  statsError: ErrorKey | null;
  onRetryStats: () => void;
  isSelf: boolean;
  blueColor: string;
  redColor: string;
  navigate: (screen: ScreenName) => void;
  friendRequestButton: React.ReactNode;
  avatarEditable: boolean;
  onEditAvatar: () => void;
}

function ProfileBody({
  profile,
  stats,
  statsError,
  onRetryStats,
  isSelf,
  blueColor,
  navigate,
  friendRequestButton,
  avatarEditable,
  onEditAvatar,
}: ProfileBodyProps): React.ReactElement {
  const { t } = useTranslation();
  return (
    <div className="fade-in" style={{ padding: 28, overflow: 'auto', height: '100%' }}>
      <ProfileHeader
        profile={profile}
        isSelf={isSelf}
        friendRequestButton={friendRequestButton}
        avatarEditable={avatarEditable}
        onEditAvatar={onEditAvatar}
      />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 18 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <ProfileStats profile={profile} stats={stats} statsError={statsError} onRetryStats={onRetryStats} blueColor={blueColor} />

          {/* ELO graph */}
          <div className="card" style={{ padding: 20 }}>
            <div className="row" style={{ marginBottom: 14 }}>
              <div className="t-h3">{t('profile.ratingProgression')}</div>
              <div className="spacer"/>
              <span className="chip amber" style={{ fontSize: 11 }}>{t('profile.comingSoon')}</span>
            </div>
            <div style={{
              height: 120,
              display: 'grid',
              placeItems: 'center',
              color: 'var(--text-3)',
              fontSize: 13,
              borderRadius: 8,
              background: 'var(--surface-2)',
              border: '1px dashed var(--border)',
            }}>
              {t('profile.ratingSoon')}
            </div>
          </div>
        </div>

        {/* Right column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card" style={{ padding: 18 }}>
            <div className="row" style={{ marginBottom: 14 }}>
              <div className="t-h3">{t('profile.playstyle')}</div>
              <div className="spacer"/>
              <span className="chip amber" style={{ fontSize: 11 }}>{t('profile.comingSoon')}</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-3)', textAlign: 'center', padding: '16px 0' }}>
              {t('profile.playstyleSoon')}
            </div>
          </div>
          <div style={{ textAlign: 'center' as const }}>
            <button className="btn ghost sm" onClick={() => navigate('home')} style={{ marginTop: 4 }}>
              <Icon name="arrow-l" size={13}/> {t('common.back')}
            </button>
          </div>
        </div>
      </div>

    </div>
  );
}

interface OwnProfileViewProps {
  navigate: (screen: ScreenName) => void;
  blueColor: string;
  redColor: string;
}

function OwnProfileView({ navigate, blueColor, redColor }: OwnProfileViewProps): React.ReactElement {
  const { profile, stats, isLoading, profileError, statsError, retryProfile, retryStats } = useCurrentUser();
  const updateAvatarUrl = useUserStore((s) => s.updateAvatarUrl);
  const [pickerOpen, setPickerOpen] = React.useState(false);

  if (isLoading) return <ProfileLoadState loading error="errors.generic" onRetry={retryProfile} onHome={() => navigate('home')} />;
  if (!profile) {
    return <ProfileLoadState loading={false} error={profileError ?? 'errors.generic'} onRetry={retryProfile} onHome={() => navigate('home')} />;
  }

  return (
    <>
      <ProfileBody
        profile={profile}
        stats={stats}
        statsError={statsError}
        onRetryStats={retryStats}
        isSelf={true}
        blueColor={blueColor}
        redColor={redColor}
        navigate={navigate}
        friendRequestButton={null}
        avatarEditable
        onEditAvatar={() => setPickerOpen(true)}
      />
      <AvatarPickerModal
        isOpen={pickerOpen}
        avatarUrl={profile.avatarUrl}
        displayName={profile.username}
        onClose={() => setPickerOpen(false)}
        onSave={updateAvatarUrl}
      />
    </>
  );
}

interface PublicProfileViewProps {
  userId: string;
  navigate: (screen: ScreenName) => void;
  blueColor: string;
  redColor: string;
}

function PublicProfileView({ userId, navigate, blueColor, redColor }: PublicProfileViewProps): React.ReactElement {
  const { t } = useTranslation();
  const {
    profile,
    stats,
    loading,
    error,
    statsError,
    reload,
    retryStats,
    isSelf,
    sendFriendRequest,
    requestSent,
    isFriend,
    requestLoading,
    requestError,
  } = usePublicProfile(userId);

  if (loading || !profile) {
    return <ProfileLoadState loading={loading} error={error ?? 'errors.generic'} onRetry={reload} onHome={() => navigate('home')} />;
  }

  const friendRequestButton = isSelf ? null : isFriend ? (
    <span className="chip green"><Icon name="check" size={11} /> {t('friends.isFriend')}</span>
  ) : (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
      <button
        className="btn primary"
        onClick={() => void sendFriendRequest()}
        disabled={requestSent || requestLoading}
      >
        <Icon name="plus" size={14}/>
        {requestSent ? t('profile.requestSent') : requestLoading ? t('common.sending') : t('friends.add')}
      </button>
      {requestError && (
        <span className="t-cap" style={{ color: 'var(--danger-text)', fontSize: 11 }}>{t(requestError)}</span>
      )}
    </div>
  );

  return (
    <ProfileBody
      profile={profile}
      stats={stats}
      statsError={statsError}
      onRetryStats={retryStats}
      isSelf={isSelf}
      blueColor={blueColor}
      redColor={redColor}
      navigate={navigate}
      friendRequestButton={friendRequestButton}
      avatarEditable={false}
      onEditAvatar={() => {}}
    />
  );
}

export function ViewProfile({ navigate, blueColor, redColor, userId }: ViewProfileProps): React.ReactElement {
  if (userId) {
    return <PublicProfileView userId={userId} navigate={navigate} blueColor={blueColor} redColor={redColor} />;
  }
  return <OwnProfileView navigate={navigate} blueColor={blueColor} redColor={redColor} />;
}
