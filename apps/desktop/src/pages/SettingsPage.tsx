import React from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, TabList, TabPanel } from '@/components/ui';
import type { ScreenName } from '@ultimate-tricki/types';
import { AdminSection } from '@/components/settings/admin/AdminSection';
import { useAdmin } from '@/hooks/useAdmin';
import { SettingsAppearance } from '@/components/settings/SettingsAppearance';
import { SettingsAudio } from '@/components/settings/SettingsAudio';
import { SettingsGameplay } from '@/components/settings/SettingsGameplay';
import { SettingsA11y } from '@/components/settings/SettingsA11y';
import { SettingsAccount } from '@/components/settings/SettingsAccount';
import { SettingsApplication } from '@/components/settings/SettingsApplication';
import { SettingsDeveloper } from '@/components/settings/SettingsDeveloper';

export interface ViewSettingsProps {
  navigate: (screen: ScreenName) => void;
  blueColor: string;
}

type SectionKey = 'appearance' | 'audio' | 'gameplay' | 'a11y' | 'account' | 'application' | 'developer' | 'admin';

interface SectionDef {
  k: SectionKey;
  icon: string;
  labelKey: string;
}

const SECTIONS: SectionDef[] = [
  { k: 'appearance',  icon: 'palette',       labelKey: 'settings.sections.appearance' },
  { k: 'audio',       icon: 'volume',        labelKey: 'settings.sections.audio' },
  { k: 'gameplay',    icon: 'gamepad',       labelKey: 'settings.sections.gameplay' },
  { k: 'a11y',        icon: 'accessibility', labelKey: 'settings.sections.a11y' },
  { k: 'account',     icon: 'user',          labelKey: 'settings.sections.account' },
  { k: 'application', icon: 'download',      labelKey: 'settings.sections.application' },
  { k: 'developer',   icon: 'cpu',           labelKey: 'settings.sections.developer' },
];

/** Listed only when the server confirms the user is an admin (see useAdmin). */
const ADMIN_SECTION: SectionDef = { k: 'admin', icon: 'shield', labelKey: 'settings.sections.admin' };

export function ViewSettings({ navigate }: ViewSettingsProps): React.ReactElement {
  const { t } = useTranslation();
  const [selected, setSection] = React.useState<SectionKey>('appearance');
  const { isAdmin } = useAdmin();
  const sections = isAdmin === true ? [...SECTIONS, ADMIN_SECTION] : SECTIONS;
  // Falls back when admin access goes away (sign-out, account switch).
  const section: SectionKey = selected === 'admin' && isAdmin !== true ? 'appearance' : selected;

  return (
    <div
      className="fade-in"
      style={{ display: 'grid', gridTemplateColumns: '220px 1fr', height: '100%', overflow: 'hidden' }}
    >
      {/* Sidebar */}
      <div
        style={{
          background: 'var(--surface)',
          borderRight: '1px solid var(--border)',
          padding: 16,
          overflow: 'auto',
        }}
      >
        <div className="t-tag" style={{ padding: '4px 10px', marginBottom: 8 }}>
          {t('settings.title')}
        </div>
        <TabList
          id="settings"
          label={t('settings.title')}
          tabs={sections.map((s) => ({ key: s.k, label: <><Icon name={s.icon} size={15} className="nav-icon" /><span>{t(s.labelKey)}</span></> }))}
          value={section}
          onChange={setSection}
          tabClassName={(on) => `nav-item ${on ? 'active' : ''}`}
        />
      </div>

      {/* Content */}
      <TabPanel id="settings" value={section} style={{ padding: 28, overflow: 'auto' }}>
        {section === 'appearance' && <SettingsAppearance />}
        {section === 'audio'      && <SettingsAudio />}
        {section === 'gameplay'   && <SettingsGameplay />}
        {section === 'a11y'       && <SettingsA11y />}
        {section === 'account'    && <SettingsAccount />}
        {section === 'application' && <SettingsApplication />}
        {section === 'developer'  && <SettingsDeveloper navigate={navigate} />}
        {section === 'admin'      && <AdminSection navigate={navigate} />}
      </TabPanel>
    </div>
  );
}
