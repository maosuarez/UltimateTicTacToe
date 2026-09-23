// useRecordDownload.ts — records an anonymous download event when a desktop
// download link is clicked (openspec admin-console-mvp, web-distribution).
// Fire-and-forget: the link's href navigation is never blocked or delayed.
import { useCallback } from 'react';
import type { ReleaseDownload } from '@/hooks/useLatestRelease';
import { supabaseService } from '@/services/supabase.service';
import { downloadEventPlatform } from '@/utils/desktopRelease';

export function useRecordDownload(releaseTag: string | null): (download: ReleaseDownload) => void {
  return useCallback(
    (download: ReleaseDownload) => {
      const platform = downloadEventPlatform(download.platform);
      if (platform === null || releaseTag === null) return;
      void supabaseService.downloads.record(platform, download.name, releaseTag);
    },
    [releaseTag],
  );
}
