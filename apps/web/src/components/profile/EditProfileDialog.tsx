'use client';

import { useTranslation } from 'react-i18next';
import type { UserProfile } from '@/types/user.types';
import { useUserStore } from '@/stores/userStore';
import { Dialog } from '@/components/ui';
import { UsernameEditor } from './UsernameEditor';
import { ProfileAvatarButton } from './ProfileAvatarButton';

interface EditProfileDialogProps { profile: UserProfile; onEditAvatar: () => void; onClose: () => void }

/** Avatar and username in one place. */
export function EditProfileDialog({ profile, onEditAvatar, onClose }: EditProfileDialogProps): React.ReactElement {
  const { t } = useTranslation();
  const updateUsername = useUserStore((s) => s.updateUsername);
  return (
    <Dialog labelledBy="edit-profile" width="420px" onClose={onClose}>
      <h2 id="edit-profile" className="t-h2">{t('profile.editProfile')}</h2>
      <div style={{ display: 'grid', justifyItems: 'center', gap: 16, padding: '8px 0' }}>
        <ProfileAvatarButton displayName={profile.username} userId={profile.id} avatarUrl={profile.avatarUrl} editable editLabel={t('profile.changeAvatar')} onEdit={onEditAvatar} />
        <UsernameEditor username={profile.username} onSave={(name) => updateUsername(profile, name)} />
      </div>
      <button type="button" className="btn" onClick={onClose}>{t('common.close')}</button>
    </Dialog>
  );
}
