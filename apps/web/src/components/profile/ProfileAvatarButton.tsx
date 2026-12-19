'use client';

// The profile header's avatar — a plain `Avatar` for a visitor, or a clickable
// trigger for the owner that opens `AvatarPickerModal` (wired by the caller).

import { Avatar } from '@/components/ui';
import type { FriendOnlineStatus } from '@/types/friends.types';

interface ProfileAvatarButtonProps {
  displayName: string;
  avatarUrl: string | null;
  status?: FriendOnlineStatus;
  editable: boolean;
  editLabel: string;
  onEdit: () => void;
}

export function ProfileAvatarButton({ displayName, avatarUrl, status, editable, editLabel, onEdit }: ProfileAvatarButtonProps): React.ReactElement {
  const avatar = <Avatar name={displayName} size={96} square avatarUrl={avatarUrl} gradient="linear-gradient(140deg, #F59E0B, #EF4444)" status={status} />;

  if (!editable) return avatar;

  return (
    <button
      type="button"
      onClick={onEdit}
      aria-label={editLabel}
      style={{ padding: 0, border: 'none', background: 'none', cursor: 'pointer', borderRadius: 24 }}
    >
      {avatar}
    </button>
  );
}
