// useLatestRelease.ts — fetches the latest desktop release info from
// /api/latest-release (server-side GitHub access, see
// src/services/github.service.ts) for the Settings > Application "download
// the desktop app" section.
import { useEffect, useState } from 'react';
import { detectMobileOs } from '@/utils/platform';

export interface ReleaseDownload {
  name: string;
  size: number;
  platform: string;
  url: string;
}

export interface LatestRelease {
  version: string;
  tagName: string;
  publishedAt: string;
  notes: string | null;
  downloads: ReleaseDownload[];
}

interface UseLatestReleaseResult {
  release: LatestRelease | null;
  loading: boolean;
  error: string | null;
}

export function useLatestRelease(): UseLatestReleaseResult {
  const [release, setRelease] = useState<LatestRelease | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetch('/api/latest-release')
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed: ${res.status}`);
        return res.json() as Promise<LatestRelease>;
      })
      .then((data) => {
        if (!cancelled) setRelease(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return { release, loading, error };
}

/** Best-effort detection of the visitor's desktop OS, to highlight the right download; null on phones and tablets. */
export function detectPlatform(): string | null {
  if (typeof navigator === 'undefined') return null;
  // Android also says Linux, and iOS says Mac OS X.
  if (detectMobileOs() !== null) return null;
  const ua = navigator.userAgent;
  if (/Windows/i.test(ua)) return 'windows-x86_64';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'darwin-aarch64';
  if (/Linux/i.test(ua)) return 'linux-x86_64';
  return null;
}
