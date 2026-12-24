'use client';

// Ported from apps/desktop/src/pages/SettingsPage.tsx (ViewSettings) — same
// Appearance / Audio / Gameplay / Accessibility / Account / Developer tabs,
// backed by the same settingsStore shape. The Developer tab drops the Python
// Agents launcher: that tooling is desktop-only (native process management),
// so web only exposes the Developer Mode toggle itself.

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, TabList, TabPanel } from '@/components/ui';
import { SettingsAppearance } from '@/components/settings/SettingsAppearance';
import { SettingsAudio } from '@/components/settings/SettingsAudio';
import { SettingsGameplay } from '@/components/settings/SettingsGameplay';
import { SettingsA11y } from '@/components/settings/SettingsA11y';
import { SettingsAccount } from '@/components/settings/SettingsAccount';
import { SettingsApplication } from '@/components/settings/SettingsApplication';
import { SettingsDeveloper } from '@/components/settings/SettingsDeveloper';

type SectionKey = 'appearance' | 'audio' | 'gameplay' | 'a11y' | 'account' | 'application' | 'developer';

interface SectionDef {
  k: SectionKey;
  icon: string;
}

const SECTIONS: SectionDef[] = [
  { k: 'appearance', icon: 'palette' },
  { k: 'audio', icon: 'volume' },
  { k: 'gameplay', icon: 'gamepad' },
  { k: 'a11y', icon: 'accessibility' },
  { k: 'account', icon: 'user' },
  { k: 'application', icon: 'download' },
  { k: 'developer', icon: 'cpu' },
];

export default function SettingsPage(): React.ReactElement {
  const { t } = useTranslation();
  const [section, setSection] = useState<SectionKey>('appearance');
  const sectionTabs = SECTIONS.map((s) => ({
    key: s.k,
    label: <><Icon name={s.icon} size={15} className="nav-icon" /><span>{t(`settings.sections.${s.k}`)}</span></>,
  }));

  // Deep link, e.g. /settings?section=application from the Home desktop banner.
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get('section');
    const match = SECTIONS.find((s) => s.k === requested);
    if (match !== undefined) setSection(match.k);
  }, []);

  return (
    <div
      className="fade-in settings-layout"
    >
      <div className="settings-nav">
        <div className="t-tag" style={{ padding: '4px 10px', marginBottom: 8 }}>{t('settings.title')}</div>
        <TabList
          id="settings"
          label={t('settings.title')}
          className="settings-tabs"
          tabs={sectionTabs}
          value={section}
          onChange={setSection}
          tabClassName={(selected) => `nav-item${selected ? ' active' : ''}`}
        />
      </div>

      <TabPanel id="settings" value={section} className="page-pad settings-content">
        {section === 'appearance' && <SettingsAppearance />}
        {section === 'audio' && <SettingsAudio />}
        {section === 'gameplay' && <SettingsGameplay />}
        {section === 'a11y' && <SettingsA11y />}
        {section === 'account' && <SettingsAccount />}
        {section === 'application' && <SettingsApplication />}
        {section === 'developer' && <SettingsDeveloper />}
      </TabPanel>
    </div>
  );
}
