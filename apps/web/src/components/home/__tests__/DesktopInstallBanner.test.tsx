import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';
import type { LatestRelease } from '@/hooks/useLatestRelease';

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode } & Record<string, unknown>) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

let releaseState: { release: LatestRelease | null; loading: boolean; error: string | null };
vi.mock('@/hooks/useLatestRelease', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useLatestRelease')>();
  return { ...actual, useLatestRelease: () => releaseState };
});

const { record } = vi.hoisted(() => ({ record: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/services/supabase.service', () => ({ supabaseService: { downloads: { record } } }));

import { DESKTOP_BANNER_DISMISSED_KEY, DesktopInstallBanner } from '../DesktopInstallBanner';
import { downloadForPlatform } from '@/utils/desktopRelease';

const release: LatestRelease = {
  version: '0.3.0', tagName: 'v0.3.0', publishedAt: '2026-09-20T00:00:00Z', notes: null,
  downloads: [
    { name: 'tricki_0.3.0_x64-setup.zip', size: 1, platform: 'windows-x86_64', url: 'https://example.test/win-setup.zip' },
    { name: 'tricki_0.3.0_amd64.AppImage', size: 1, platform: 'linux-x86_64', url: 'https://example.test/linux.AppImage' },
  ],
};
const UA = {
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)',
  unknown: 'SomeBot/1.0',
};
const setUserAgent = (ua: string) => vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(ua);

beforeEach(() => {
  record.mockClear();
  window.localStorage.clear();
  releaseState = { release, loading: false, error: null };
  setUserAgent(UA.windows);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('DesktopInstallBanner', () => {
  it('offers a one-click download of the latest release for the detected OS, with the desktop features', () => {
    render(<DesktopInstallBanner />);
    const cta = screen.getByRole('link', { name: /Download for Windows/ });
    // Windows gets the zipped installer so browsers don't block the unsigned .exe.
    expect(cta).toHaveAttribute('href', 'https://example.test/win-setup.zip');
    expect(cta).toHaveTextContent('v0.3.0');
    expect(screen.getByTestId('detected-platform')).toHaveTextContent('Windows detected');
    for (const feature of ['Visual AI Builder', 'Local AI Opponents', 'Zero-latency Offline Play', 'Offline Tournaments']) {
      expect(screen.getByText(feature)).toBeInTheDocument();
    }
  });

  it('records a download event on click without changing the link target', () => {
    render(<DesktopInstallBanner />);
    const cta = screen.getByRole('link', { name: /Download for Windows/ });
    fireEvent.click(cta);
    expect(record).toHaveBeenCalledTimes(1);
    expect(record).toHaveBeenCalledWith('windows', 'tricki_0.3.0_x64-setup.zip', 'v0.3.0');
    expect(cta).toHaveAttribute('href', 'https://example.test/win-setup.zip');
  });

  it('does not record anything for the "All platforms" link', () => {
    render(<DesktopInstallBanner />);
    fireEvent.click(screen.getByRole('link', { name: /All platforms/ }));
    expect(record).not.toHaveBeenCalled();
  });

  it('links to every platform in Settings > Application', () => {
    render(<DesktopInstallBanner />);
    expect(screen.getByRole('link', { name: /All platforms/ })).toHaveAttribute('href', '/settings?section=application');
  });

  it('shows a disabled loading button while the release is fetched', () => {
    releaseState = { release: null, loading: true, error: null };
    render(<DesktopInstallBanner />);
    expect(screen.getByRole('button', { name: /Checking latest version/ })).toBeDisabled();
  });

  it('falls back to the download list when the OS has no artifact, is unknown, or the release failed', () => {
    setUserAgent(UA.mac);
    const { unmount } = render(<DesktopInstallBanner />);
    expect(screen.getByRole('link', { name: /Download Desktop App/ })).toHaveAttribute('href', '/settings?section=application');
    unmount();

    setUserAgent(UA.unknown);
    render(<DesktopInstallBanner />);
    expect(screen.queryByTestId('detected-platform')).toBeNull();
    expect(screen.getByRole('link', { name: /Download Desktop App/ })).toBeInTheDocument();
    cleanup();

    setUserAgent(UA.windows);
    releaseState = { release: null, loading: false, error: 'Request failed: 502' };
    render(<DesktopInstallBanner />);
    expect(screen.getByRole('link', { name: /Download Desktop App/ })).toBeInTheDocument();
  });

  it('can be dismissed, and stays dismissed after a reload', () => {
    const { unmount } = render(<DesktopInstallBanner />);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss desktop app banner' }));
    expect(screen.queryByRole('region', { name: 'Desktop app' })).toBeNull();
    expect(window.localStorage.getItem(DESKTOP_BANNER_DISMISSED_KEY)).toBe('1');
    unmount();

    render(<DesktopInstallBanner />);
    expect(screen.queryByRole('region', { name: 'Desktop app' })).toBeNull();
  });
});

describe('downloadForPlatform', () => {
  it('picks the artifact of the platform, or null', () => {
    expect(downloadForPlatform(release, 'linux-x86_64')?.url).toBe('https://example.test/linux.AppImage');
    expect(downloadForPlatform(release, 'windows-x86_64')?.name).toMatch(/\.zip$/);
    expect(downloadForPlatform(release, 'darwin-aarch64')).toBeNull();
    expect(downloadForPlatform(release, null)).toBeNull();
    expect(downloadForPlatform(null, 'linux-x86_64')).toBeNull();
  });
});
