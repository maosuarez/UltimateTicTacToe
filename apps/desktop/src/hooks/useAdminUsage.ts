// useAdminUsage.ts — Admin → Usage metrics panel data, loaded when the panel opens.

import type { ErrorKey } from '@/utils/errorMessage';
import { useEffect } from 'react';
import type { AdminUsageMetrics } from '@ultimate-tricki/types';
import { useAdminStore } from '@/stores/adminStore';

export function useAdminUsage(): { usage: AdminUsageMetrics | null; loading: boolean; error: ErrorKey | null; refresh: () => void } {
  const usage = useAdminStore((s) => s.usage);
  const loading = useAdminStore((s) => s.usageLoading);
  const error = useAdminStore((s) => s.usageError);
  const loadUsage = useAdminStore((s) => s.loadUsage);

  useEffect(() => {
    void loadUsage();
  }, [loadUsage]);

  return { usage, loading, error, refresh: () => void loadUsage() };
}
