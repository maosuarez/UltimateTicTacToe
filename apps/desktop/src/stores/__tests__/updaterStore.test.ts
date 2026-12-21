import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AvailableUpdate } from '@/services/updater.service';

const checkForUpdate = vi.fn();
const getCurrentVersion = vi.fn();
const relaunchApp = vi.fn();
vi.mock('@/services/updater.service', () => ({
  checkForUpdate: () => checkForUpdate(),
  getCurrentVersion: () => getCurrentVersion(),
  relaunchApp: () => relaunchApp(),
}));

import { resetUpdaterStore, useUpdaterStore } from '@/stores/updaterStore';

const store = () => useUpdaterStore.getState();

function fakeUpdate(install: AvailableUpdate['install'] = async () => {}): AvailableUpdate {
  return { version: '1.4.0', notes: '- Faster AI\n- Bug fixes', install };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  resetUpdaterStore();
});

describe('updaterStore', () => {
  it('starts idle with the banner visible', () => {
    expect(store().status).toBe('idle');
    expect(store().bannerDismissed).toBe(false);
  });

  it('goes through checking to available with version and changelog notes', async () => {
    let resolve: (u: AvailableUpdate) => void = () => {};
    checkForUpdate.mockReturnValue(new Promise<AvailableUpdate>((r) => { resolve = r; }));

    const pending = store().checkForUpdate();
    expect(store().status).toBe('checking');
    resolve(fakeUpdate());
    await pending;

    expect(store()).toMatchObject({ status: 'available', latestVersion: '1.4.0', notes: '- Faster AI\n- Bug fixes' });
  });

  it('marks up-to-date when no update exists', async () => {
    checkForUpdate.mockResolvedValue(null);
    await store().checkForUpdate();
    expect(store()).toMatchObject({ status: 'up-to-date', latestVersion: null });
  });

  it('surfaces errors on a manual check', async () => {
    checkForUpdate.mockRejectedValue(new TypeError('Failed to fetch'));
    await store().checkForUpdate();
    expect(store()).toMatchObject({ status: 'error', error: 'errors.offline' });
  });

  it('fails silently on a startup check', async () => {
    checkForUpdate.mockRejectedValue(new Error('offline'));
    await store().checkForUpdate({ silent: true });
    expect(store()).toMatchObject({ status: 'idle', error: null });
    expect(console.debug).toHaveBeenCalled();
  });

  it('does not start a second check while one is in flight', async () => {
    checkForUpdate.mockReturnValue(new Promise(() => {}));
    void store().checkForUpdate();
    void store().checkForUpdate();
    expect(checkForUpdate).toHaveBeenCalledTimes(1);
  });

  it('reports download progress, then relaunches', async () => {
    const seen: Array<number | null> = [];
    const unsubscribe = useUpdaterStore.subscribe((s) => seen.push(s.progress));
    checkForUpdate.mockResolvedValue(fakeUpdate(async (onProgress) => {
      expect(store().status).toBe('downloading');
      onProgress(40);
      onProgress(100);
    }));
    await store().checkForUpdate();
    await store().installUpdate();
    unsubscribe();

    expect(seen).toEqual(expect.arrayContaining([0, 40, 100]));
    expect(store().status).toBe('ready');
    expect(relaunchApp).toHaveBeenCalledTimes(1);
  });

  it('moves to error when the install fails and allows a retry', async () => {
    const install = vi.fn<AvailableUpdate['install']>().mockRejectedValueOnce(new Error('bad signature')).mockResolvedValueOnce();
    checkForUpdate.mockResolvedValue(fakeUpdate(install));
    await store().checkForUpdate();

    await store().installUpdate();
    expect(store()).toMatchObject({ status: 'error', error: 'errors.generic', latestVersion: '1.4.0' });

    await store().installUpdate();
    expect(install).toHaveBeenCalledTimes(2);
    expect(store().status).toBe('ready');
  });

  it('ignores install when no update is pending', async () => {
    await store().installUpdate();
    expect(store().status).toBe('idle');
  });

  it('dismisses the banner without touching update state', async () => {
    checkForUpdate.mockResolvedValue(fakeUpdate());
    await store().checkForUpdate();
    store().dismissBanner();
    expect(store()).toMatchObject({ bannerDismissed: true, status: 'available' });
  });

  it('loads the installed version once', async () => {
    getCurrentVersion.mockResolvedValue('1.3.0');
    await store().loadCurrentVersion();
    await store().loadCurrentVersion();
    expect(store().currentVersion).toBe('1.3.0');
    expect(getCurrentVersion).toHaveBeenCalledTimes(1);
  });
});
