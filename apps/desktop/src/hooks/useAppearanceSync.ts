import { useEffect } from 'react';
import { buildAccentVars, buildRedVars } from '@ultimate-tricki/ui';
import { useSettingsStore } from '@/stores/settingsStore';
import { useThemeSync } from './useThemeSync';

/** Puts the visual settings (density, colours, theme, motion) on the document root. */
export function useAppearanceSync(): void {
  const { colorX: accentColor, colorO: oColor, theme, reduceMotion, density } = useSettingsStore();

  useEffect(() => {
    document.documentElement.setAttribute('data-density', density);
  }, [density]);

  useEffect(() => {
    const rootStyle = document.documentElement.style;
    for (const [name, value] of Object.entries(buildAccentVars(accentColor))) rootStyle.setProperty(name, value);
    for (const [name, value] of Object.entries(buildRedVars(oColor))) rootStyle.setProperty(name, value);
  }, [accentColor, oColor]);

  useThemeSync(theme);

  useEffect(() => {
    document.documentElement.setAttribute('data-reduce-motion', String(reduceMotion));
  }, [reduceMotion]);
}
