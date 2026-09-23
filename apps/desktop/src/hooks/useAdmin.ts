// useAdmin.ts — whether the signed-in user is an admin (openspec
// admin-console-mvp). Re-asks the server whenever the session changes and
// resets on sign-out. `isAdmin` is null while unknown; only `true` shows the
// Admin section.

import { useEffect } from 'react';
import { useAdminStore } from '@/stores/adminStore';
import { useUserStore } from '@/stores/userStore';

export function useAdmin(): { isAdmin: boolean | null } {
  const userId = useUserStore((s) => s.session?.userId ?? null);
  const isGuest = useUserStore((s) => s.isGuest || (s.session?.isAnonymous ?? false));
  const refreshIsAdmin = useAdminStore((s) => s.refreshIsAdmin);
  const isAdmin = useAdminStore((s) => (s.checkedUserId === userId ? s.isAdmin : null));

  useEffect(() => {
    void refreshIsAdmin(userId, isGuest);
  }, [userId, isGuest, refreshIsAdmin]);

  return { isAdmin };
}
