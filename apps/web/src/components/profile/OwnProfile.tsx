'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useUserStore } from '@/stores/userStore';
import { AvatarPickerModal, Icon } from '@/components/ui';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { EditProfileDialog } from './EditProfileDialog';
import { ProfileBody } from './ProfileBody';
import { ProfileLoadState } from './ProfileLoadState';

interface OwnProfileProps { onBack: () => void; backLabel: string }

/** The reader's own profile, with what only its owner can change. */
export function OwnProfile({ onBack, backLabel }: OwnProfileProps): React.ReactElement {
  const { t } = useTranslation();
  const { profile, stats, error, statsError, retry } = useCurrentUser();
  const updateAvatarUrl = useUserStore((s) => s.updateAvatarUrl);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [editing, setEditing] = useState(false);

  if (!profile) return <ProfileLoadState loading={error === null} error={error ?? 'errors.generic'} onRetry={retry} onBack={onBack} backLabel={backLabel} />;
  return (
    <>
      <ProfileBody
        profile={profile}
        stats={stats}
        statsError={statsError}
        onRetryStats={retry}
        onBack={onBack}
        backLabel={backLabel}
        onEditAvatar={() => setPickerOpen(true)}
        actions={<button type="button" className="btn" onClick={() => setEditing(true)}><Icon name="edit" size={14} /> {t('profile.editProfile')}</button>}
      />
      {editing && <EditProfileDialog profile={profile} onEditAvatar={() => { setEditing(false); setPickerOpen(true); }} onClose={() => setEditing(false)} />}
      <AvatarPickerModal isOpen={pickerOpen} userId={profile.id} avatarUrl={profile.avatarUrl} onClose={() => setPickerOpen(false)} onSave={(avatarUrl) => updateAvatarUrl(profile, avatarUrl)} />
    </>
  );
}
