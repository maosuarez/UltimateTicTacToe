import React, { type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../components/ui';
import { OAuthButtons } from '../components/auth/OAuthButtons';
import type { ScreenName } from '@ultimate-tricki/types';
import { useSettingsStore } from '../stores/settingsStore';
import { useUserStore } from '../stores/userStore';
import { useNetworkStore } from '../stores/network.store';
import { useMatchStore } from '../stores/matchStore';
import { useUpdaterStore } from '@/stores/updaterStore';
import { UsernameEditor } from '@/components/settings/UsernameEditor';
import { AdminSection } from '@/components/settings/admin/AdminSection';
import { useAdmin } from '@/hooks/useAdmin';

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


interface SettingsGroupProps {
  title: string;
  children: React.ReactNode;
}

function SettingsGroup({ title, children }: SettingsGroupProps): React.ReactElement {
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
      className="row"
      style={{
        padding: '14px 18px',
        borderBottom: last ? 'none' : '1px solid var(--border)',
        gap: 16,
      }}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13.5, fontWeight: 600 }}>{label}</div>
        {desc && <div className="t-cap" style={{ marginTop: 2 }}>{desc}</div>}
      </div>
      {control}
    </div>
  );
}

interface ToggleProps {
  on: boolean;
  onChange: (v: boolean) => void;
}

const Toggle: FC<ToggleProps> = ({ on, onChange }) => (
  <div className={`switch ${on ? 'on' : ''}`} onClick={() => onChange(!on)} />
);

const COLORS_X = ['#3B82F6', '#06B6D4', '#8B5CF6', '#22C55E'] as const;
const COLORS_O = ['#EF4444', '#F59E0B', '#EC4899', '#71717A'] as const;

type ThemeValue = 'dark' | 'light' | 'system';
type DensityValue = 'compact' | 'comfortable' | 'spacious';

function SettingsAppearance(): React.ReactElement {
  const { t } = useTranslation();
  const { theme, density, language, colorX, colorO, setTheme, setDensity, setLanguage, setColorX, setColorO } =
    useSettingsStore();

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
    { v: 'en', label: 'English' },
    { v: 'es', label: 'Español' },
  ];

  return (
    <div>
      <div className="t-h1" style={{ marginBottom: 18 }}>{t('settings.appearance.title')}</div>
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
            <div className="row" style={{ gap: 6 }}>
              {COLORS_X.map((c) => (
                <div
                  key={c}
                  onClick={() => setColorX(c)}
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: '50%',
                    background: c,
                    border: c === colorX ? '2px solid var(--text)' : '2px solid transparent',
                    boxShadow: c === colorX ? '0 0 0 2px var(--card)' : 'none',
                    cursor: 'pointer',
                  }}
                />
              ))}
            </div>
          }
        />
        <SettingsRow
          label={t('settings.appearance.colorO')}
          desc={t('settings.appearance.colorODesc')}
          last
          control={
            <div className="row" style={{ gap: 6 }}>
              {COLORS_O.map((c) => (
                <div
                  key={c}
                  onClick={() => setColorO(c)}
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: '50%',
                    background: c,
                    border: c === colorO ? '2px solid var(--text)' : '2px solid transparent',
                    boxShadow: c === colorO ? '0 0 0 2px var(--card)' : 'none',
                    cursor: 'pointer',
                  }}
                />
              ))}
            </div>
          }
        />
      </SettingsGroup>
    </div>
  );
}


function SettingsAudio(): React.ReactElement {
  const { t } = useTranslation();
  const { colorX, volumeMaster, volumeSfx, volumeMusic, mutedAll, setVolumeMaster, setVolumeSfx, setVolumeMusic, setMutedAll } =
    useSettingsStore();

  return (
    <div>
      <div className="t-h1" style={{ marginBottom: 10 }}>{t('settings.audio.title')}</div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6, marginBottom: 18 }}>
        <span className="chip amber"><Icon name="info" size={11} /> {t('settings.audio.statusChip')}</span>
        <span className="t-cap">{t('settings.audio.statusNote')}</span>
      </div>
      <SettingsGroup title={t('settings.audio.mixGroup')}>
        <SettingsRow
          label={t('settings.audio.muteAll')}
          desc={t('settings.audio.muteAllDesc')}
          control={<Toggle on={mutedAll} onChange={setMutedAll} />}
        />
        <SettingsRow
          label={t('settings.audio.masterVolume')}
          desc={`Master · ${volumeMaster}%`}
          control={
            <input
              type="range"
              min={0}
              max={100}
              value={volumeMaster}
              onChange={(e) => setVolumeMaster(Number(e.target.value))}
              style={{ width: 180, accentColor: colorX }}
            />
          }
        />
        <SettingsRow
          label={t('settings.audio.sfxVolume')}
          desc={`${t('settings.audio.sfxDesc')} · ${volumeSfx}%`}
          control={
            <input
              type="range"
              min={0}
              max={100}
              value={volumeSfx}
              onChange={(e) => setVolumeSfx(Number(e.target.value))}
              style={{ width: 180, accentColor: colorX }}
            />
          }
        />
        <SettingsRow
          label={t('settings.audio.musicVolume')}
          desc={`${t('settings.audio.musicDesc')} · ${volumeMusic}%`}
          last
          control={
            <input
              type="range"
              min={0}
              max={100}
              value={volumeMusic}
              onChange={(e) => setVolumeMusic(Number(e.target.value))}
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
  const {
    showCoordinates,
    highlightLastMove,
    confirmResign,
    setShowCoordinates,
    setHighlightLastMove,
    setConfirmResign,
  } = useSettingsStore();

  return (
    <div>
      <div className="t-h1" style={{ marginBottom: 18 }}>{t('settings.gameplay.title')}</div>
      <SettingsGroup title={t('settings.gameplay.behaviorGroup')}>
        <SettingsRow
          label={t('settings.gameplay.showCoordinates')}
          desc={t('settings.gameplay.showCoordinatesDesc')}
          control={<Toggle on={showCoordinates} onChange={setShowCoordinates} />}
        />
        <SettingsRow
          label={t('settings.gameplay.highlightLastMove')}
          desc={t('settings.gameplay.highlightLastMoveDesc')}
          control={<Toggle on={highlightLastMove} onChange={setHighlightLastMove} />}
        />
        <SettingsRow
          label={t('settings.gameplay.confirmResign')}
          desc={t('settings.gameplay.confirmResignDesc')}
          last
          control={<Toggle on={confirmResign} onChange={setConfirmResign} />}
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
      <div className="t-h1" style={{ marginBottom: 18 }}>{t('settings.a11y.title')}</div>
      <SettingsGroup title={t('settings.a11y.visualGroup')}>
        <SettingsRow
          label={t('settings.a11y.reduceMotion')}
          desc={t('settings.a11y.reduceMotionDesc')}
          last
          control={<Toggle on={reduceMotion} onChange={setReduceMotion} />}
        />
      </SettingsGroup>
    </div>
  );
}


function SettingsAccount(): React.ReactElement {
  const { t } = useTranslation();
  const { session, profile, isGuest, guestName, updateUsername, openLogin, requestSignOut } = useUserStore();
  // Signing in swaps the user id, which would orphan an online room or match.
  const hasOnlineRoom = useNetworkStore((s) => s.roomCode !== null);
  const hasActiveMatch = useMatchStore((s) => s.activeMatch !== null && s.activeMatch.result === null);
  const signInBlocked = hasOnlineRoom || hasActiveMatch;

  if (isGuest) {
    const name = guestName ?? 'Guest';
    return (
      <div>
        <div className="t-h1" style={{ marginBottom: 18 }}>{t('settings.account.title')}</div>
        <SettingsGroup title={t('settings.account.currentSession')}>
          <SettingsRow
            label={t('settings.account.guestMode')}
            desc={signInBlocked ? t('settings.account.signInBlocked') : t('settings.account.guestPlayingAs', { name })}
            last
            control={
              <button className="btn sm primary" disabled={signInBlocked} onClick={openLogin}>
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
      </div>
    );
  }

  const email = session?.email ?? '—';
  const rating = profile?.rating ?? '—';

  return (
    <div>
      <div className="t-h1" style={{ marginBottom: 18 }}>{t('settings.account.title')}</div>
      <SettingsGroup title={t('settings.account.profile')}>
        <SettingsRow
          label={t('settings.account.email')}
          desc={`${email} · verified`}
          control={<span className="t-mono" style={{ color: 'var(--text-2)' }}>{email}</span>}
        />
        {profile && (
          <SettingsRow
            label={t('settings.account.username')}
            desc={t('settings.account.usernameDesc')}
            control={<UsernameEditor username={profile.username} onSave={updateUsername} />}
          />
        )}
        <SettingsRow
          label={t('settings.account.eloRating')}
          last
          control={<span className="t-mono">{rating}</span>}
        />
      </SettingsGroup>
      <SettingsGroup title={t('settings.account.session')}>
        <SettingsRow
          label={t('settings.account.signOut')}
          desc={t('settings.account.signOutDesc')}
          last
          control={
            <button className="btn sm" onClick={requestSignOut}>
              {t('settings.account.signOut')}
            </button>
          }
        />
      </SettingsGroup>
    </div>
  );
}

function SettingsApplication(): React.ReactElement {
  const { t } = useTranslation();
  const { status, currentVersion, latestVersion, notes, progress, error, checkForUpdate, installUpdate, loadCurrentVersion } =
    useUpdaterStore();

  // Reuse the startup check's result; only check when nothing has been checked yet.
  React.useEffect(() => {
    void loadCurrentVersion();
    if (useUpdaterStore.getState().status === 'idle') void checkForUpdate();
  }, [loadCurrentVersion, checkForUpdate]);

  return (
    <div>
      <div className="t-h1" style={{ marginBottom: 18 }}>{t('settings.application.title')}</div>
      <SettingsGroup title={t('settings.application.version')}>
        <SettingsRow
          label={t('settings.application.installedVersion')}
          desc={currentVersion ? `v${currentVersion}` : t('settings.application.reading')}
          control={
            status === 'checking' || status === 'idle' ? (
              <span className="chip"><Icon name="spinner" size={11} /> {t('settings.application.checking')}</span>
            ) : status === 'up-to-date' ? (
              <span className="chip green"><Icon name="check" size={11} /> {t('settings.application.upToDate')}</span>
            ) : status === 'available' ? (
              <span className="chip blue">{t('settings.application.updateAvailable', { version: latestVersion })}</span>
            ) : status === 'downloading' ? (
              <span className="chip blue">{t('settings.application.downloading')}{progress !== null ? ` · ${progress}%` : '…'}</span>
            ) : status === 'ready' ? (
              <span className="chip green">{t('settings.application.restarting')}</span>
            ) : (
              <span className="chip red">{t('settings.application.checkFailed')}</span>
            )
          }
        />
        {status === 'available' && (
          <SettingsRow
            label={t('settings.application.updateTo', { version: latestVersion })}
            desc={notes ?? t('settings.application.newVersionReady')}
            last
            control={
              <button className="btn sm primary" onClick={() => void installUpdate()}>
                <Icon name="download" size={13} /> {t('settings.application.installAndRestart')}
              </button>
            }
          />
        )}
        {status === 'downloading' && (
          <div style={{ padding: '0 18px 14px' }}>
            <div style={{ height: 6, background: 'var(--surface-2)', borderRadius: 3, overflow: 'hidden' }}>
              <div style={{
                width: `${progress ?? 0}%`, height: '100%', background: 'var(--blue)',
                borderRadius: 3, transition: 'width 200ms ease',
              }} />
            </div>
          </div>
        )}
        {(status === 'up-to-date' || status === 'error') && (
          <SettingsRow
            label={t('settings.application.checkForUpdates')}
            desc={error ?? t('settings.application.runningLatest')}
            last
            control={
              <button className="btn sm" onClick={() => void checkForUpdate()}>
                {t('settings.application.checkAgain')}
              </button>
            }
          />
        )}
      </SettingsGroup>
    </div>
  );
}

interface SettingsDeveloperProps {
  navigate: (screen: ScreenName) => void;
}

function SettingsDeveloper({ navigate }: SettingsDeveloperProps): React.ReactElement {
  const { t } = useTranslation();
  const { developerMode, setDeveloperMode } = useSettingsStore();

  return (
    <div>
      <div className="t-h1" style={{ marginBottom: 18 }}>{t('settings.developer.title')}</div>
      <SettingsGroup title={t('settings.developer.devModeGroup')}>
        <SettingsRow
          label={t('settings.developer.enableDevMode')}
          desc={t('settings.developer.enableDevModeDesc')}
          control={<Toggle on={developerMode} onChange={setDeveloperMode} />}
        />
        {developerMode && (
          <div style={{ padding: '8px 18px 10px', borderBottom: '1px solid var(--border)' }}>
            <span className="chip amber" style={{ fontSize: 11 }}>
              {t('settings.developer.warning')}
            </span>
          </div>
        )}
        {developerMode && (
          <SettingsRow
            label={t('settings.developer.pythonAgents')}
            desc={t('settings.developer.pythonAgentsEnabledDesc')}
            last
            control={
              <button className="btn sm" onClick={() => navigate('developer-agents')}>
                {t('common.open')}
              </button>
            }
          />
        )}
        {!developerMode && (
          <SettingsRow
            label={t('settings.developer.pythonAgents')}
            desc={t('settings.developer.pythonAgentsDisabledDesc')}
            last
            control={
              <button className="btn sm" disabled style={{ opacity: 0.4, cursor: 'not-allowed' }}>
                {t('common.open')}
              </button>
            }
          />
        )}
      </SettingsGroup>
    </div>
  );
}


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
        {sections.map((s) => (
          <div
            key={s.k}
            onClick={() => setSection(s.k)}
            className={`nav-item ${section === s.k ? 'active' : ''}`}
          >
            <Icon name={s.icon} size={15} className="nav-icon" />
            <span>{t(s.labelKey)}</span>
          </div>
        ))}
      </div>

      {/* Content */}
      <div style={{ padding: 28, overflow: 'auto' }}>
        {section === 'appearance' && <SettingsAppearance />}
        {section === 'audio'      && <SettingsAudio />}
        {section === 'gameplay'   && <SettingsGameplay />}
        {section === 'a11y'       && <SettingsA11y />}
        {section === 'account'    && <SettingsAccount />}
        {section === 'application' && <SettingsApplication />}
        {section === 'developer'  && <SettingsDeveloper navigate={navigate} />}
        {section === 'admin'      && <AdminSection navigate={navigate} />}
      </div>
    </div>
  );
}
