import { useEffect } from 'react';
import { buildAccentVars } from '@ultimate-tricki/ui';
import { useSettingsStore } from '@/stores/settingsStore';

// Mirrors appearance/accessibility settings onto <html> so global CSS reacts:
// data-density drives spacing tokens, colorX drives the master accent, and
// data-reduce-motion suppresses animations. Ported from apps/desktop/src/App.tsx.
export function useSettingsDomSync(): void {
  const density = useSettingsStore((s) => s.density);
  const colorX = useSettingsStore((s) => s.colorX);
  const colorO = useSettingsStore((s) => s.colorO);
  const reduceMotion = useSettingsStore((s) => s.reduceMotion);

  useEffect(() => {
    document.documentElement.setAttribute('data-density', density);
  }, [density]);

  useEffect(() => {
    const rootStyle = document.documentElement.style;
    for (const [name, value] of Object.entries(buildAccentVars(colorX))) rootStyle.setProperty(name, value);
    rootStyle.setProperty('--red', colorO);
  }, [colorX, colorO]);

  useEffect(() => {
    document.documentElement.setAttribute('data-reduce-motion', String(reduceMotion));
  }, [reduceMotion]);
}
