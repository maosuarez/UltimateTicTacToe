import { describe, expect, it } from 'vitest';
import { guessDirectDownloadPlatform, preferCompressedDownloads } from '../desktopRelease';

const P = 'Ultimate.Tic.Tac.Toe_0.4.0';
const withPlatform = (names: string[]) =>
  names.map((name) => ({ name, platform: guessDirectDownloadPlatform(name) })).filter((d) => d.platform !== null);

describe('guessDirectDownloadPlatform', () => {
  it('classifies raw and compressed installers of every platform', () => {
    expect(guessDirectDownloadPlatform(`${P}_x64-setup.exe`)).toBe('windows-x86_64');
    expect(guessDirectDownloadPlatform(`${P}_x64-setup.zip`)).toBe('windows-x86_64');
    expect(guessDirectDownloadPlatform(`${P}_aarch64.dmg`)).toBe('darwin-aarch64');
    expect(guessDirectDownloadPlatform(`${P}_aarch64.dmg.zip`)).toBe('darwin-aarch64');
    expect(guessDirectDownloadPlatform(`${P}_amd64.deb.tar.gz`)).toBe('linux-x86_64');
    expect(guessDirectDownloadPlatform(`${P}_amd64.AppImage.tar.gz`)).toBe('linux-x86_64');
  });

  it('ignores updater bundles and signatures', () => {
    for (const name of ['Ultimate.Tic.Tac.Toe.app.tar.gz', `${P}_x64-setup.nsis.zip`, `${P}_x64-setup.exe.sig`, `${P}_amd64.AppImage.sig`]) {
      expect(guessDirectDownloadPlatform(name)).toBeNull();
    }
  });
});

describe('preferCompressedDownloads', () => {
  it('offers only the compressed copy of each installer that has one', () => {
    const downloads = withPlatform([
      `${P}_x64-setup.exe`, `${P}_x64-setup.zip`,
      `${P}_aarch64.dmg`, `${P}_aarch64.dmg.zip`,
      `${P}_amd64.deb`, `${P}_amd64.deb.tar.gz`,
      `${P}_amd64.AppImage`, `${P}_amd64.AppImage.tar.gz`,
    ]);
    expect(preferCompressedDownloads(downloads).map((d) => d.name)).toEqual([
      `${P}_x64-setup.zip`, `${P}_aarch64.dmg.zip`, `${P}_amd64.deb.tar.gz`, `${P}_amd64.AppImage.tar.gz`,
    ]);
  });

  it('keeps raw installers without a compressed copy (older releases)', () => {
    const downloads = withPlatform([`${P}_x64-setup.exe`, `${P}_amd64.deb`, `${P}_amd64.AppImage.tar.gz`, `${P}_amd64.AppImage`]);
    expect(preferCompressedDownloads(downloads).map((d) => d.name)).toEqual([
      `${P}_x64-setup.exe`, `${P}_amd64.deb`, `${P}_amd64.AppImage.tar.gz`,
    ]);
  });
});
