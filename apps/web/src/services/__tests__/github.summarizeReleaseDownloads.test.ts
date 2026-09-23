import { describe, expect, it } from 'vitest';
import { summarizeReleaseDownloads, type GithubRelease } from '@/services/github.service';

const release = (tag: string, counts: number[], name = ''): GithubRelease => ({
  tag_name: tag, name, html_url: '', published_at: '2026-09-01T00:00:00Z', body: null,
  assets: counts.map((c, i) => ({ id: i, name: `asset-${i}`, size: 1, download_count: c })),
});

describe('summarizeReleaseDownloads', () => {
  it('sums asset downloads per release and keeps each asset count', () => {
    const [r] = summarizeReleaseDownloads([release('v0.5.5', [30, 10], 'Release 0.5.5')]);

    expect(r).toEqual({
      tag: 'v0.5.5', name: 'Release 0.5.5', publishedAt: '2026-09-01T00:00:00Z', total: 40,
      assets: [{ name: 'asset-0', downloads: 30 }, { name: 'asset-1', downloads: 10 }],
    });
  });

  it('falls back to the tag as name and totals 0 for a release without assets', () => {
    const [r] = summarizeReleaseDownloads([release('v0.1.0', [])]);

    expect(r.name).toBe('v0.1.0');
    expect(r.total).toBe(0);
  });
});
