import { useEffect } from 'react';
import { buildAccentVars, buildRedVars } from '@ultimate-tricki/ui';
import { useSettingsStore } from '@/stores/settingsStore';

// Mirrors appearance/accessibility settings onto <html> so global CSS reacts:
// data-density drives spacing tokens, colorX drives the master accent, and
// data-reduce-motion suppresses animations. Ported from apps/desktop/src/App.tsx.
export function useSettingsDomSync(): void {
  const theme = useSettingsStore((s) => s.theme);
  const density = useSettingsStore((s) => s.density);
  const colorX = useSettingsStore((s) => s.colorX);
  const colorO = useSettingsStore((s) => s.colorO);
  const reduceMotion = useSettingsStore((s) => s.reduceMotion);

  // Mirrors apps/desktop/src/App.tsx: 'dark'/'light' set data-theme directly,
  // 'system' follows the OS prefers-color-scheme, live-updating on change.
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.setAttribute('data-theme', 'dark');
      return;
    }
    if (theme === 'light') {
      root.setAttribute('data-theme', 'light');
      return;
    }
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const applySystemTheme = (prefersDark: boolean): void => {
      root.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
    };
    applySystemTheme(media.matches);
    const onChange = (e: MediaQueryListEvent): void => applySystemTheme(e.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-density', density);
  }, [density]);

  useEffect(() => {
    const rootStyle = document.documentElement.style;
    for (const [name, value] of Object.entries(buildAccentVars(colorX))) rootStyle.setProperty(name, value);
    for (const [name, value] of Object.entries(buildRedVars(colorO))) rootStyle.setProperty(name, value);
  }, [colorX, colorO]);

  useEffect(() => {
    document.documentElement.setAttribute('data-reduce-motion', String(reduceMotion));
  }, [reduceMotion]);
}
