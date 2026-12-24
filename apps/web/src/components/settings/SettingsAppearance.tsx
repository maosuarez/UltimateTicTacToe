'use client';

import { useTranslation } from 'react-i18next';
import { ColorChoice } from '@/components/ui';
import { SettingsGroup, SettingsRow } from '@/components/settings/SettingsGroup';
import { useSettingsStore } from '@/stores/settingsStore';

const COLORS_X = { '#3B82F6': 'blue', '#06B6D4': 'cyan', '#8B5CF6': 'violet', '#22C55E': 'green' };
const COLORS_O = { '#EF4444': 'red', '#F59E0B': 'amber', '#EC4899': 'pink', '#71717A': 'gray' };
type ThemeValue = 'dark' | 'light' | 'system';
type DensityValue = 'compact' | 'comfortable' | 'spacious';

export function SettingsAppearance(): React.ReactElement {
  const { t } = useTranslation();
  const { theme, density, language, colorX, colorO, setTheme, setDensity, setLanguage, setColorX, setColorO } =
    useSettingsStore();

  const colorNames = (colors: Record<string, string>): Record<string, string> =>
    Object.fromEntries(Object.entries(colors).map(([hex, key]) => [hex, t(`settings.appearance.colors.${key}`)]));
  const themeOptions: { v: ThemeValue; label: string }[] = [
    { v: 'dark', label: t('settings.appearance.modes.dark') },
    { v: 'light', label: t('settings.appearance.modes.light') },
    { v: 'system', label: t('settings.appearance.modes.system') },
  ];
  const densityOptions: { v: DensityValue; label: string }[] = [
    { v: 'compact', label: t('settings.appearance.densities.compact') },
    { v: 'comfortable', label: t('settings.appearance.densities.comfortable') },
    { v: 'spacious', label: t('settings.appearance.densities.spacious') },
  ];
  const languageOptions: { v: 'en' | 'es'; label: string }[] = [
    { v: 'en', label: t('settings.appearance.languages.en') },
    { v: 'es', label: t('settings.appearance.languages.es') },
  ];

  return (
    <div>
      <h1 className="t-h1" style={{ marginBottom: 18 }}>{t('settings.appearance.title')}</h1>
      <SettingsGroup title={t('settings.appearance.themeGroup')}>
        <SettingsRow
          label={t('settings.appearance.language')}
          desc={t('settings.appearance.languageDesc')}
          control={
            <div className="segmented-group" role="group" aria-label={t('settings.appearance.language')}>
              {languageOptions.map(({ v, label }) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={language === v}
                  className={`segmented-btn${language === v ? ' active' : ''}`}
                  onClick={() => setLanguage(v)}
                >
                  {label}
                </button>
              ))}
            </div>
          }
        />
        <SettingsRow
          label={t('settings.appearance.mode')}
          desc={t('settings.appearance.modeDesc')}
          control={
            <div className="segmented-group" role="group" aria-label={t('settings.appearance.mode')}>
              {themeOptions.map(({ v, label }) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={theme === v}
                  className={`segmented-btn${theme === v ? ' active' : ''}`}
                  onClick={() => setTheme(v)}
                >
                  {label}
                </button>
              ))}
            </div>
          }
        />
        <SettingsRow
          label={t('settings.appearance.density')}
          desc={t('settings.appearance.densityDesc')}
          last
          control={
            <div className="segmented-group" role="group" aria-label={t('settings.appearance.density')}>
              {densityOptions.map(({ v, label }) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={density === v}
                  className={`segmented-btn${density === v ? ' active' : ''}`}
                  onClick={() => setDensity(v)}
                >
                  {label}
                </button>
              ))}
            </div>
          }
        />
      </SettingsGroup>
      <SettingsGroup title={t('settings.appearance.playerColors')}>
        <SettingsRow
          label={t('settings.appearance.colorX')}
          desc={t('settings.appearance.colorXDesc')}
          control={
            <ColorChoice name="color-x" label={t('settings.appearance.colorX')} colors={colorNames(COLORS_X)} value={colorX} onChange={setColorX} />
          }
        />
        <SettingsRow
          label={t('settings.appearance.colorO')}
          desc={t('settings.appearance.colorODesc')}
          last
          control={
            <ColorChoice name="color-o" label={t('settings.appearance.colorO')} colors={colorNames(COLORS_O)} value={colorO} onChange={setColorO} />
          }
        />
      </SettingsGroup>
    </div>
  );
}
