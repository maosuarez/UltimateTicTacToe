'use client';

import type { ComponentProps, ReactElement } from 'react';
import { useAvatarUrl } from '@/hooks/useAvatarUrl';
import Avatar from './Avatar';

/** `Avatar` for views that know the account but not its picture. Initials until it arrives. */
export function AccountAvatar({ userId, ...props }: Omit<ComponentProps<typeof Avatar>, 'avatarUrl'>): ReactElement {
  const avatarUrl = useAvatarUrl(props.botTier ? null : userId);
  return <Avatar {...props} avatarUrl={avatarUrl} userId={avatarUrl === undefined ? null : userId} />;
}
