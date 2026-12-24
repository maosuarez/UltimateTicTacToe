import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ScreenName } from '@ultimate-tricki/types';
import { useUserStore } from '@/stores/userStore';
import { EditProfileDialog } from '@/components/profile/EditProfileDialog';
import { FriendActions } from '@/components/profile/FriendActions';
import { ProfileBody } from '@/components/profile/ProfileBody';
import { ProfileLoadState } from '@/components/profile/ProfileLoadState';
import { AvatarPickerModal, Icon } from '@/components/ui';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { usePublicProfile } from '@/hooks/usePublicProfile';

interface ProfileViewProps {
  navigate: (screen: ScreenName) => void;
  blueColor: string;
  redColor: string;
  onBack: () => void;
  backLabel: string;
}

function OwnProfileView({ blueColor, redColor, onBack, backLabel }: ProfileViewProps): React.ReactElement {
  const { t } = useTranslation();
  const { profile, stats, isLoading, profileError, statsError, retryProfile, retryStats } = useCurrentUser();
  const updateAvatarUrl = useUserStore((s) => s.updateAvatarUrl);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [editing, setEditing] = useState(false);

  if (isLoading || !profile) {
    return <ProfileLoadState loading={isLoading} error={profileError ?? 'errors.generic'} onRetry={retryProfile} onBack={onBack} backLabel={backLabel} />;
  }
  return (
    <>
      <ProfileBody
        profile={profile}
        stats={stats}
        statsError={statsError}
        onRetryStats={retryStats}
        onBack={onBack}
        backLabel={backLabel}
        blueColor={blueColor}
        redColor={redColor}
        onEditAvatar={() => setPickerOpen(true)}
        actions={<button type="button" className="btn" onClick={() => setEditing(true)}><Icon name="edit" size={14} /> {t('profile.editProfile')}</button>}
      />
      {editing && <EditProfileDialog profile={profile} onEditAvatar={() => { setEditing(false); setPickerOpen(true); }} onClose={() => setEditing(false)} />}
      <AvatarPickerModal isOpen={pickerOpen} userId={profile.id} avatarUrl={profile.avatarUrl} onClose={() => setPickerOpen(false)} onSave={updateAvatarUrl} />
    </>
  );
}

function PublicProfileView({ userId, navigate, blueColor, redColor, onBack, backLabel }: ProfileViewProps & { userId: string }): React.ReactElement {
  const { t } = useTranslation();
  const p = usePublicProfile(userId);
  if (p.loading || !p.profile) {
    return <ProfileLoadState loading={p.loading} error={p.error ?? 'errors.generic'} onRetry={p.reload} onBack={onBack} backLabel={backLabel} />;
  }
  const actions = p.isFriend ? <FriendActions profile={p.profile} onChallenge={() => navigate('lobby')} /> : (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
      <button type="button" className="btn primary" onClick={() => void p.sendFriendRequest()} disabled={p.requestSent || p.requestLoading}>
        <Icon name="plus" size={14} /> {p.requestSent ? t('profile.requestSent') : p.requestLoading ? t('common.sending') : t('friends.add')}
      </button>
      {p.requestError && <span className="t-cap" style={{ color: 'var(--danger-text)' }}>{t(p.requestError)}</span>}
    </div>
  );
  return (
    <ProfileBody
      profile={p.profile}
      stats={p.stats}
      statsError={p.statsError}
      onRetryStats={p.retryStats}
      onBack={onBack}
      backLabel={backLabel}
      blueColor={blueColor}
      redColor={redColor}
      actions={actions}
    />
  );
}

/** The reader's own profile, or somebody else's when `userId` is another account. */
export function ViewProfile({ userId, ...props }: ProfileViewProps & { userId?: string }): React.ReactElement {
  const myId = useUserStore((s) => s.session?.userId);
  return userId !== undefined && userId !== myId ? <PublicProfileView key={userId} userId={userId} {...props} /> : <OwnProfileView {...props} />;
}
