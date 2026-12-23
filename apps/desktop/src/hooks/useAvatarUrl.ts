import { useEffect } from 'react';
import { useAvatarStore } from '@/stores/avatar.store';

/** Saved avatar of an account: null when it never chose one, undefined while it is not known. */
export function useAvatarUrl(userId: string | null | undefined): string | null | undefined {
  const request = useAvatarStore((s) => s.request);
  useEffect(() => { if (userId) request(userId); }, [userId, request]);
  return useAvatarStore((s) => (userId ? s.avatars[userId] : undefined));
}
