import { useUserStore } from '../stores/userStore';

export interface OnlineIdentity {
  /** Signed-in accounts need the profile username to host or join; guests never wait. */
  ready: boolean;
  /** No profile and nothing loading it. Not read from the store's `error`, which other requests clear. */
  failed: boolean;
  retry: () => void;
}

export function useOnlineIdentity(): OnlineIdentity {
  const isGuest = useUserStore((s) => s.isGuest);
  const profile = useUserStore((s) => s.profile);
  const isLoading = useUserStore((s) => s.isLoading);
  const userId = useUserStore((s) => s.session?.userId);
  const fetchProfile = useUserStore((s) => s.fetchProfile);
  const ready = isGuest || profile !== null;
  return {
    ready,
    failed: !ready && !isLoading && userId !== undefined,
    retry: () => { if (userId) void fetchProfile(userId); },
  };
}
