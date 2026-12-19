import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, cleanup } from '@testing-library/react';
import { useSettingsDomSync } from '../useSettingsDomSync';
import { useSettingsStore } from '@/stores/settingsStore';

// jsdom does not implement matchMedia, so we provide a minimal fake that
// supports the addEventListener/removeEventListener API used by the hook and
// lets tests flip the simulated OS color-scheme preference.
function installMatchMediaMock(initialPrefersDark: boolean): {
  setPrefersDark: (value: boolean) => void;
} {
  let prefersDark = initialPrefersDark;
  const listeners = new Set<(e: MediaQueryListEvent) => void>();

  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    get matches() {
      return query === '(prefers-color-scheme: dark)' && prefersDark;
    },
    media: query,
    addEventListener: (_: string, listener: (e: MediaQueryListEvent) => void) => {
      listeners.add(listener);
    },
    removeEventListener: (_: string, listener: (e: MediaQueryListEvent) => void) => {
      listeners.delete(listener);
    },
  })) as unknown as typeof window.matchMedia;

  return {
    setPrefersDark: (value: boolean) => {
      prefersDark = value;
      listeners.forEach((listener) => listener({ matches: value } as MediaQueryListEvent));
    },
  };
}

beforeEach(() => {
  localStorage.clear();
  useSettingsStore.setState({ theme: 'dark' });
  document.documentElement.removeAttribute('data-theme');
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('useSettingsDomSync — theme', () => {
  it('sets data-theme="dark" when theme is dark', () => {
    installMatchMediaMock(false);
    useSettingsStore.setState({ theme: 'dark' });

    renderHook(() => useSettingsDomSync());

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('sets data-theme="light" when theme is light', () => {
    installMatchMediaMock(true);
    useSettingsStore.setState({ theme: 'light' });

    renderHook(() => useSettingsDomSync());

    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('follows the OS preference when theme is system', () => {
    installMatchMediaMock(true);
    useSettingsStore.setState({ theme: 'system' });

    renderHook(() => useSettingsDomSync());

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('updates data-theme when the OS preference changes while theme is system', () => {
    const { setPrefersDark } = installMatchMediaMock(false);
    useSettingsStore.setState({ theme: 'system' });

    renderHook(() => useSettingsDomSync());

    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    setPrefersDark(true);

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('switches data-theme when the store theme changes from light to dark', () => {
    installMatchMediaMock(false);
    useSettingsStore.setState({ theme: 'light' });

    const { rerender } = renderHook(() => useSettingsDomSync());
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    useSettingsStore.setState({ theme: 'dark' });
    rerender();

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });
});

describe('useSettingsDomSync — density', () => {
  it('sets data-density="comfortable" by default', () => {
    installMatchMediaMock(false);
    useSettingsStore.setState({ theme: 'dark', density: 'comfortable' });

    renderHook(() => useSettingsDomSync());

    expect(document.documentElement.getAttribute('data-density')).toBe('comfortable');
  });

  it('updates data-density on <html> for compact, comfortable, and spacious', () => {
    installMatchMediaMock(false);
    useSettingsStore.setState({ theme: 'dark', density: 'comfortable' });

    const { rerender } = renderHook(() => useSettingsDomSync());
    expect(document.documentElement.getAttribute('data-density')).toBe('comfortable');

    useSettingsStore.setState({ density: 'compact' });
    rerender();
    expect(document.documentElement.getAttribute('data-density')).toBe('compact');

    useSettingsStore.setState({ density: 'spacious' });
    rerender();
    expect(document.documentElement.getAttribute('data-density')).toBe('spacious');

    useSettingsStore.setState({ density: 'comfortable' });
    rerender();
    expect(document.documentElement.getAttribute('data-density')).toBe('comfortable');
  });
});

describe('useSettingsDomSync — colors', () => {
  it('derives the full primary token suite from colorX', () => {
    installMatchMediaMock(false);
    useSettingsStore.setState({ theme: 'dark', colorX: '#22C55E' });

    renderHook(() => useSettingsDomSync());

    const rootStyle = document.documentElement.style;
    expect(rootStyle.getPropertyValue('--primary')).toBe('#22C55E');
    expect(rootStyle.getPropertyValue('--blue')).toBe('#22C55E');
    expect(rootStyle.getPropertyValue('--primary-hi')).toContain('#22C55E');
    expect(rootStyle.getPropertyValue('--primary-dim')).toContain('#22C55E');
    expect(rootStyle.getPropertyValue('--blue-hi')).toContain('#22C55E');
    expect(rootStyle.getPropertyValue('--blue-dim')).toContain('#22C55E');
  });

  it('derives --red, --red-hi, and --red-dim from colorO', () => {
    installMatchMediaMock(false);
    useSettingsStore.setState({ theme: 'dark', colorO: '#8B5CF6' });

    renderHook(() => useSettingsDomSync());

    const rootStyle = document.documentElement.style;
    expect(rootStyle.getPropertyValue('--red')).toBe('#8B5CF6');
    expect(rootStyle.getPropertyValue('--red-hi')).toContain('#8B5CF6');
    expect(rootStyle.getPropertyValue('--red-dim')).toContain('#8B5CF6');
  });

  it('updates all CSS custom properties on document.documentElement when colorX or colorO change', () => {
    installMatchMediaMock(false);
    useSettingsStore.setState({ theme: 'dark', colorX: '#3B82F6', colorO: '#EF4444' });

    const { rerender } = renderHook(() => useSettingsDomSync());
    const rootStyle = document.documentElement.style;
    expect(rootStyle.getPropertyValue('--primary')).toBe('#3B82F6');
    expect(rootStyle.getPropertyValue('--red')).toBe('#EF4444');

    useSettingsStore.setState({ colorX: '#F59E0B', colorO: '#14B8A6' });
    rerender();

    expect(rootStyle.getPropertyValue('--primary')).toBe('#F59E0B');
    expect(rootStyle.getPropertyValue('--blue')).toBe('#F59E0B');
    expect(rootStyle.getPropertyValue('--red')).toBe('#14B8A6');
    expect(rootStyle.getPropertyValue('--red-hi')).toContain('#14B8A6');
  });
});

describe('useSettingsDomSync — danger tokens', () => {
  it('leaves the danger tokens alone when the player colors change', () => {
    installMatchMediaMock(false);
    useSettingsStore.setState({ theme: 'dark', colorX: '#22C55E', colorO: '#22C55E' });

    renderHook(() => useSettingsDomSync());

    const rootStyle = document.documentElement.style;
    const names = Array.from({ length: rootStyle.length }, (_, i) => rootStyle.item(i));
    expect(names.filter((n) => n.includes('danger'))).toEqual([]);
    expect(rootStyle.getPropertyValue('--red')).toBe('#22C55E');
  });
});
