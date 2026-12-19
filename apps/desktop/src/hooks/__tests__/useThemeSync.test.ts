// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { buildRedVars, buildAccentVars } from '@ultimate-tricki/ui';
import { useThemeSync } from '../useThemeSync';

type Listener = (e: MediaQueryListEvent) => void;

function mockMatchMedia(initialDark: boolean) {
  let dark = initialDark;
  const listeners = new Set<Listener>();
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    get matches() { return query === '(prefers-color-scheme: dark)' && dark; },
    media: query,
    addEventListener: (_: string, l: Listener) => { listeners.add(l); },
    removeEventListener: (_: string, l: Listener) => { listeners.delete(l); },
  })) as unknown as typeof window.matchMedia;
  return {
    listeners,
    setDark: (value: boolean) => {
      dark = value;
      listeners.forEach((l) => l({ matches: value } as MediaQueryListEvent));
    },
  };
}

const theme = () => document.documentElement.getAttribute('data-theme');

beforeEach(() => document.documentElement.removeAttribute('data-theme'));
afterEach(() => cleanup());

describe('useThemeSync', () => {
  it('sets fixed themes without listening', () => {
    const os = mockMatchMedia(true);
    renderHook(() => useThemeSync('light'));
    expect(theme()).toBe('light');
    expect(os.listeners.size).toBe(0);
  });

  it('follows the OS while system is selected', () => {
    const os = mockMatchMedia(false);
    renderHook(() => useThemeSync('system'));
    expect(theme()).toBe('light');
    expect(os.listeners.size).toBe(1);
    os.setDark(true);
    expect(theme()).toBe('dark');
  });

  it('stops listening when another theme is chosen', () => {
    const os = mockMatchMedia(false);
    const { rerender } = renderHook(({ t }) => useThemeSync(t), { initialProps: { t: 'system' as 'system' | 'dark' } });
    rerender({ t: 'dark' });
    expect(os.listeners.size).toBe(0);
    os.setDark(false);
    expect(theme()).toBe('dark');
  });

  it('stops listening on unmount', () => {
    const os = mockMatchMedia(false);
    const { unmount } = renderHook(() => useThemeSync('system'));
    unmount();
    expect(os.listeners.size).toBe(0);
  });
});

describe('player colors vs danger tokens', () => {
  it('never emit danger variables', () => {
    const vars = { ...buildAccentVars('#22C55E'), ...buildRedVars('#22C55E') };
    expect(Object.keys(vars).filter((k) => k.includes('danger'))).toEqual([]);
  });
});
