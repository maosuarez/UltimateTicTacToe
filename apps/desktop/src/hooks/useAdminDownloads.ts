// useAdminDownloads.ts — Admin → Downloads panel data: recorded web download
// clicks (Supabase) and GitHub release download counts. Loaded when the panel
// opens; a GitHub failure only marks the GitHub counts unavailable.

import type { ErrorKey } from '@/utils/errorMessage';
import { useCallback, useEffect } from 'react';
import type { DownloadMetrics, GithubReleaseDownloads } from '@ultimate-tricki/types';
import { useAdminStore } from '@/stores/adminStore';
import { useUserStore } from '@/stores/userStore';
import { totalReleaseDownloads } from '@/services/githubReleases.service';

export interface UseAdminDownloadsResult {
  clicks: DownloadMetrics | null;
  github: GithubReleaseDownloads[] | null;
  githubTotal: number | null;
  githubUnavailable: boolean;
  loading: boolean;
  error: ErrorKey | null;
  refresh: () => void;
}

export function useAdminDownloads(): UseAdminDownloadsResult {
  const accessToken = useUserStore((s) => s.session?.accessToken ?? null);
  const clicks = useAdminStore((s) => s.downloads);
  const github = useAdminStore((s) => s.github);
  const githubUnavailable = useAdminStore((s) => s.githubUnavailable);
  const loading = useAdminStore((s) => s.downloadsLoading);
  const error = useAdminStore((s) => s.downloadsError);
  const loadDownloads = useAdminStore((s) => s.loadDownloads);

  const refresh = useCallback(() => {
    if (accessToken !== null) void loadDownloads(accessToken);
  }, [accessToken, loadDownloads]);

  useEffect(refresh, [refresh]);

  return {
    clicks, github, githubUnavailable, loading, error, refresh,
    githubTotal: github === null ? null : totalReleaseDownloads(github),
  };
}
