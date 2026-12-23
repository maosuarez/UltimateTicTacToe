'use client';

// Ported from apps/desktop/src/pages/SettingsPage.tsx (ViewSettings) — same
// Appearance / Audio / Gameplay / Accessibility / Account / Developer tabs,
// backed by the same settingsStore shape. The Developer tab drops the Python
// Agents launcher: that tooling is desktop-only (native process management),
// so web only exposes the Developer Mode toggle itself.

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { ColorChoice, Icon, Switch, TabList, TabPanel } from '@/components/ui';
import { AndroidBetaButton } from '@/components/home/AndroidBetaButton';
import { OAuthButtons } from '@/components/auth/OAuthButtons';
import { useSettingsStore } from '@/stores/settingsStore';
import { useUserStore } from '@/stores/userStore';
import { UsernameEditor } from '@/components/profile/UsernameEditor';
import { useAuthSession } from '@/hooks/useAuthSession';
import { usePlayerName } from '@/hooks/usePlayerName';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useLatestRelease, detectPlatform } from '@/hooks/useLatestRelease';
import { useRecordDownload } from '@/hooks/useRecordDownload';
import { useFormat } from '@/hooks/useFormat';
import { PLATFORM_LABELS } from '@/utils/desktopRelease';
import { detectMobileOs, type MobileOs } from '@/utils/platform';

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

function SettingsGroup({ title, children }: { title: string; children: React.ReactNode }): React.ReactElement {
  return (
    <div style={{ marginBottom: 28 }}>
      <div className="t-h3" style={{ marginBottom: 12 }}>{title}</div>
      <div className="card" style={{ overflow: 'hidden' }}>{children}</div>
    </div>
  );
}

interface SettingsRowProps {
  label: string;
  desc?: string;
  control: React.ReactNode;
  last?: boolean;
}

function SettingsRow({ label, desc, control, last }: SettingsRowProps): React.ReactElement {
  return (
    <div
      className="row wrap"
      style={{ padding: 'calc(var(--density-pad) + 2px) 18px', borderBottom: last ? 'none' : '1px solid var(--border)', gap: 'var(--density-gap)' }}
    >
      <div style={{ flex: '1 1 200px', minWidth: 0, overflowWrap: 'anywhere' }}>
        <div style={{ fontSize: 13.5, fontWeight: 600 }}>{label}</div>
        {desc && <div className="t-cap" style={{ marginTop: 2 }}>{desc}</div>}
      </div>
      {control}
    </div>
  );
}

const COLORS_X = { '#3B82F6': 'blue', '#06B6D4': 'cyan', '#8B5CF6': 'violet', '#22C55E': 'green' };
const COLORS_O = { '#EF4444': 'red', '#F59E0B': 'amber', '#EC4899': 'pink', '#71717A': 'gray' };

type ThemeValue = 'dark' | 'light' | 'system';
type DensityValue = 'compact' | 'comfortable' | 'spacious';

function SettingsAppearance(): React.ReactElement {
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

function SettingsAudio(): React.ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  const { colorX, volumeMaster, volumeSfx, mutedAll, setVolumeMaster, setVolumeSfx, setMutedAll } =
    useSettingsStore();

  return (
    <div>
      <h1 className="t-h1" style={{ marginBottom: 10 }}>{t('settings.audio.title')}</h1>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6, marginBottom: 18 }}>
        <span className="chip amber">{t('settings.audio.statusChip')}</span>
        <span className="t-cap">{t('settings.audio.statusNote')}</span>
      </div>
      <SettingsGroup title={t('settings.audio.mixGroup')}>
        <SettingsRow
          label={t('settings.audio.muteAll')}
          desc={t('settings.audio.muteAllDesc')}
          control={<Switch label={t('settings.audio.muteAll')} on={mutedAll} onChange={setMutedAll} />}
        />
        <SettingsRow
          label={t('settings.audio.masterVolume')}
          desc={t('settings.audio.masterDesc', { value: format.percent(volumeMaster / 100) })}
          control={
            <input
              type="range" aria-label={t('settings.audio.masterVolume')} min={0} max={100} value={volumeMaster}
              onChange={(e) => setVolumeMaster(Number(e.target.value))}
              style={{ width: 180, accentColor: colorX }}
            />
          }
        />
        <SettingsRow
          label={t('settings.audio.sfxVolume')}
          desc={t('settings.audio.sfxDesc', { value: format.percent(volumeSfx / 100) })}
          last
          control={
            <input
              type="range" aria-label={t('settings.audio.sfxVolume')} min={0} max={100} value={volumeSfx}
              onChange={(e) => setVolumeSfx(Number(e.target.value))}
              style={{ width: 180, accentColor: colorX }}
            />
          }
        />
      </SettingsGroup>
    </div>
  );
}

function SettingsGameplay(): React.ReactElement {
  const { t } = useTranslation();
  const { showCoordinates, highlightLastMove, confirmResign, setShowCoordinates, setHighlightLastMove, setConfirmResign } =
    useSettingsStore();

  return (
    <div>
      <h1 className="t-h1" style={{ marginBottom: 18 }}>{t('settings.gameplay.title')}</h1>
      <SettingsGroup title={t('settings.gameplay.behaviorGroup')}>
        <SettingsRow
          label={t('settings.gameplay.showCoordinates')}
          desc={t('settings.gameplay.showCoordinatesDesc')}
          control={<Switch label={t('settings.gameplay.showCoordinates')} on={showCoordinates} onChange={setShowCoordinates} />}
        />
        <SettingsRow
          label={t('settings.gameplay.highlightLastMove')}
          desc={t('settings.gameplay.highlightLastMoveDesc')}
          control={<Switch label={t('settings.gameplay.highlightLastMove')} on={highlightLastMove} onChange={setHighlightLastMove} />}
        />
        <SettingsRow
          label={t('settings.gameplay.confirmResign')}
          desc={t('settings.gameplay.confirmResignDesc')}
          last
          control={<Switch label={t('settings.gameplay.confirmResign')} on={confirmResign} onChange={setConfirmResign} />}
        />
      </SettingsGroup>
    </div>
  );
}

function SettingsA11y(): React.ReactElement {
  const { t } = useTranslation();
  const { reduceMotion, setReduceMotion } = useSettingsStore();

  return (
    <div>
      <h1 className="t-h1" style={{ marginBottom: 18 }}>{t('settings.a11y.title')}</h1>
      <SettingsGroup title={t('settings.a11y.visualGroup')}>
        <SettingsRow
          label={t('settings.a11y.reduceMotion')}
          desc={t('settings.a11y.reduceMotionDesc')}
          last
          control={<Switch label={t('settings.a11y.reduceMotion')} on={reduceMotion} onChange={setReduceMotion} />}
        />
      </SettingsGroup>
    </div>
  );
}

function SettingsPrivacy({ canDelete = false }: { canDelete?: boolean }): React.ReactElement {
  const { t } = useTranslation();
  return (
    <SettingsGroup title={t('settings.account.privacy')}>
      <SettingsRow
        label={t('pageTitle.privacy')}
        desc={t('settings.account.privacyDesc')}
        last={!canDelete}
        control={<Link href="/privacy" className="btn sm">{t('settings.account.read')}</Link>}
      />
      {canDelete && (
        <SettingsRow
          label={t('pageTitle.deleteAccount')}
          desc={t('settings.account.deleteDesc')}
          last
          control={<Link href="/delete-account" className="btn sm danger">{t('pageTitle.deleteAccount')}</Link>}
        />
      )}
    </SettingsGroup>
  );
}

function SettingsAccount(): React.ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const { session, isGuest, signOut } = useAuthSession();
  const playerName = usePlayerName();
  const { profile } = useCurrentUser();
  const updateUsername = useUserStore((s) => s.updateUsername);

  const handleSignOut = (): void => {
    void signOut();
    router.push('/');
  };

  if (isGuest || !session) {
    return (
      <div>
        <h1 className="t-h1" style={{ marginBottom: 18 }}>{t('settings.account.title')}</h1>
        <SettingsGroup title={t('settings.account.currentSession')}>
          <SettingsRow
            label={t('settings.account.guestMode')}
            desc={t('settings.account.guestPlayingAs', { name: playerName })}
            last
            control={
              <button className="btn sm primary" onClick={handleSignOut}>
                {t('settings.account.signIn')}
              </button>
            }
          />
        </SettingsGroup>
        {session?.isAnonymous && (
          <SettingsGroup title={t('auth.oauth.linkTitle')}>
            <div style={{ padding: '14px 18px' }}>
              <div className="t-cap" style={{ marginBottom: 10 }}>{t('auth.oauth.linkHint')}</div>
              <OAuthButtons mode="link" />
            </div>
          </SettingsGroup>
        )}
        <SettingsPrivacy />
      </div>
    );
  }

  const email = session.email;
  const rating = profile?.rating ?? '—';

  return (
    <div>
      <h1 className="t-h1" style={{ marginBottom: 18 }}>{t('settings.account.title')}</h1>
      <SettingsGroup title={t('settings.account.profile')}>
        <SettingsRow
          label={t('settings.account.email')}
          desc={t(session.emailConfirmed ? 'settings.account.emailVerified' : 'settings.account.emailUnverified', { email })}
          control={<span className="t-mono" style={{ color: 'var(--text-2)', overflowWrap: 'anywhere' }}>{email}</span>}
        />
        {profile && (
          <SettingsRow
            label={t('settings.account.username')}
            desc={t('settings.account.usernameDesc')}
            control={<UsernameEditor username={profile.username} onSave={(name) => updateUsername(profile, name)} />}
          />
        )}
        <SettingsRow label={t('settings.account.eloRating')} last control={<span className="t-mono">{rating}</span>} />
      </SettingsGroup>
      <SettingsGroup title={t('settings.account.session')}>
        <SettingsRow
          label={t('settings.account.signOut')}
          desc={t('settings.account.signOutDesc')}
          last
          control={
            <button className="btn sm" onClick={handleSignOut}>
              {t('settings.account.signOut')}
            </button>
          }
        />
      </SettingsGroup>
      <SettingsPrivacy canDelete />
    </div>
  );
}

/** Phones cannot install the desktop app: Android gets the closed test, and iOS has no app. */
function SettingsMobileApp({ os }: { os: MobileOs }): React.ReactElement {
  const { t } = useTranslation();
  return (
    <SettingsGroup title={t('settings.application.mobileApp')}>
      {os === 'android' ? (
        <SettingsRow
          label={t('androidApp.title')}
          desc={t('androidApp.body')}
          last
          control={<AndroidBetaButton />}
        />
      ) : (
        <SettingsRow label={t('settings.application.noIos')} desc={t('settings.application.noIosDesc')} last control={null} />
      )}
    </SettingsGroup>
  );
}

function SettingsApplication(): React.ReactElement {
  const { t } = useTranslation();
  const mobileOs = detectMobileOs();
  return (
    <div>
      <h1 className="t-h1" style={{ marginBottom: 18 }}>{t('settings.application.title')}</h1>
      {mobileOs === null ? <SettingsDesktopApp /> : <SettingsMobileApp os={mobileOs} />}
    </div>
  );
}

function SettingsDesktopApp(): React.ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  const { release, loading, error } = useLatestRelease();
  const recordDownload = useRecordDownload(release?.tagName ?? null);
  const platform = detectPlatform();

  const primary = release?.downloads.find((d) => d.platform === platform);
  const others = release?.downloads.filter((d) => d.platform !== platform) ?? [];

  return (
    <SettingsGroup title={t('settings.application.desktopApp')}>
      {loading && (
        <SettingsRow label={t('settings.application.latestVersion')} desc={t('settings.application.checking')} last control={<span className="chip">…</span>} />
      )}
      {error && !loading && (
        <SettingsRow
          label={t('settings.application.latestVersion')}
          desc={t('settings.application.releaseUnreachable')}
          last
          control={<span className="chip red">{t('common.error')}</span>}
        />
      )}
      {release && !loading && !error && (
        <>
          <SettingsRow
            label={t('settings.application.latestVersion')}
            desc={t('settings.application.releaseDesc', { version: release.version, date: format.date(release.publishedAt) })}
            control={<span className="chip green">{t('settings.application.available')}</span>}
          />
          {primary && (
            <SettingsRow
              label={t('settings.application.downloadFor', { os: PLATFORM_LABELS[primary.platform] ?? primary.platform })}
              desc={`${primary.name} · ${format.megabytes(primary.size)}`}
              control={
                <a className="btn sm primary" href={primary.url} onClick={() => recordDownload(primary)}>
                  <Icon name="download" size={13} /> {t('common.download')}
                </a>
              }
            />
          )}
          {others.map((d, i) => (
            <SettingsRow
              key={d.name}
              label={`${PLATFORM_LABELS[d.platform] ?? d.platform}`}
              desc={`${d.name} · ${format.megabytes(d.size)}`}
              last={i === others.length - 1}
              control={
                <a className="btn sm ghost" href={d.url} onClick={() => recordDownload(d)}>
                  <Icon name="download" size={13} /> {t('common.download')}
                </a>
              }
            />
          ))}
        </>
      )}
    </SettingsGroup>
  );
}

function SettingsDeveloper(): React.ReactElement {
  const { t } = useTranslation();
  const { developerMode, setDeveloperMode } = useSettingsStore();

  return (
    <div>
      <h1 className="t-h1" style={{ marginBottom: 18 }}>{t('settings.developer.title')}</h1>
      <SettingsGroup title={t('settings.developer.devModeGroup')}>
        <SettingsRow
          label={t('settings.developer.enableDevMode')}
          desc={t('settings.developer.enableDevModeDesc')}
          last
          control={<Switch label={t('settings.developer.enableDevMode')} on={developerMode} onChange={setDeveloperMode} />}
        />
        {developerMode && (
          <div style={{ padding: '8px 18px 10px', borderTop: '1px solid var(--border)' }}>
            <span className="chip amber" style={{ fontSize: 11 }}>
              {t('settings.developer.warning')}
            </span>
          </div>
        )}
      </SettingsGroup>
    </div>
  );
}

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
