import { describe, expect, it } from 'vitest';
import { classifyPlatform } from '../github.service';

// /api/updater-manifest classifies the bundle behind each `.sig` asset. The web
// download archives (`-setup.zip`, `.dmg.zip`, `.tar.gz` copies) must never be
// picked up as updater bundles — only the raw signed artifacts.
const P = 'Ultimate.Tic.Tac.Toe_0.5.1';

describe('classifyPlatform (updater bundles)', () => {
  it('matches the signed updater artifacts of every platform', () => {
    expect(classifyPlatform(`${P}_x64-setup.exe`)).toBe('windows-x86_64');
    expect(classifyPlatform(`${P}_x64-setup.nsis.zip`)).toBe('windows-x86_64');
    expect(classifyPlatform(`${P}_aarch64.app.tar.gz`)).toBe('darwin-aarch64');
    expect(classifyPlatform(`${P}_amd64.AppImage`)).toBe('linux-x86_64');
  });

  it('ignores the compressed web download archives', () => {
    expect(classifyPlatform(`${P}_x64-setup.zip`)).toBeNull();
    expect(classifyPlatform(`${P}_aarch64.dmg.zip`)).toBeNull();
    expect(classifyPlatform(`${P}_amd64.deb.tar.gz`)).toBeNull();
    expect(classifyPlatform(`${P}_amd64.AppImage.tar.gz`)).toBeNull();
  });
});
