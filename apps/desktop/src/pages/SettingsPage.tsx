import React, { type FC } from 'react';
import { Icon } from '../components/ui';
import type { ScreenName } from '@ultimate-tricki/types';
import { useSettingsStore } from '../stores/settingsStore';
import { useUserStore } from '../stores/userStore';
import { useAppUpdater } from '@/hooks/useAppUpdater';

export interface ViewSettingsProps {
  navigate: (screen: ScreenName) => void;
  blueColor: string;
}

type SectionKey = 'appearance' | 'audio' | 'gameplay' | 'a11y' | 'account' | 'application' | 'developer';

interface SectionDef {
  k: SectionKey;
  icon: string;
  label: string;
}

const SECTIONS: SectionDef[] = [
  { k: 'appearance',  icon: 'palette',       label: 'Appearance' },
  { k: 'audio',       icon: 'volume',        label: 'Audio' },
  { k: 'gameplay',    icon: 'gamepad',       label: 'Gameplay' },
  { k: 'a11y',        icon: 'accessibility', label: 'Accessibility' },
  { k: 'account',     icon: 'user',          label: 'Account' },
  { k: 'application', icon: 'download',      label: 'Application' },
  { k: 'developer',   icon: 'cpu',           label: 'Developer' },
];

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
  const { theme, density, colorX, colorO, setTheme, setDensity, setColorX, setColorO } =
    useSettingsStore();

  const themeOptions: { v: ThemeValue; label: string }[] = [
    { v: 'dark', label: 'Dark' },
    { v: 'light', label: 'Light' },
    { v: 'system', label: 'System' },
  ];

  const densityOptions: { v: DensityValue; label: string }[] = [
    { v: 'compact', label: 'Compact' },
    { v: 'comfortable', label: 'Comfortable' },
    { v: 'spacious', label: 'Spacious' },
  ];

  return (
    <div>
      <div className="t-h1" style={{ marginBottom: 18 }}>Appearance</div>
      <SettingsGroup title="Theme">
        <SettingsRow
          label="Mode"
          desc="Recommended: Dark"
          control={
            <div className="row" style={{ gap: 4 }}>
              {themeOptions.map(({ v, label }) => (
                <button
                  key={v}
                  className="btn sm"
                  style={theme === v ? { background: 'var(--card-hi)' } : undefined}
                  onClick={() => setTheme(v)}
                >
                  {label}
                </button>
              ))}
            </div>
          }
        />
        <SettingsRow
          label="Density"
          desc="Spacing between UI elements"
          control={
            <div className="row" style={{ gap: 4 }}>
              {densityOptions.map(({ v, label }) => (
                <button
                  key={v}
                  className="btn sm"
                  style={density === v ? { background: 'var(--card-hi)' } : undefined}
                  onClick={() => setDensity(v)}
                >
                  {label}
                </button>
              ))}
            </div>
          }
        />
      </SettingsGroup>
      <SettingsGroup title="Player Colors">
        <SettingsRow
          label="X Color"
          desc="Your piece color"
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
                    border: c === colorX ? '2px solid #fff' : '2px solid transparent',
                    cursor: 'pointer',
                  }}
                />
              ))}
            </div>
          }
        />
        <SettingsRow
          label="O Color"
          desc="Opponent piece color"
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
                    border: c === colorO ? '2px solid #fff' : '2px solid transparent',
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
  const { colorX, volumeMaster, volumeSfx, volumeMusic, mutedAll, setVolumeMaster, setVolumeSfx, setVolumeMusic, setMutedAll } =
    useSettingsStore();

  return (
    <div>
      <div className="t-h1" style={{ marginBottom: 18 }}>Audio</div>
      <SettingsGroup title="Mix">
        <SettingsRow
          label="Mute all"
          desc="Disable all audio without changing saved levels"
          control={<Toggle on={mutedAll} onChange={setMutedAll} />}
        />
        <SettingsRow
          label="Master Volume"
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
          label="Game Sound Effects"
          desc={`Click, capture, victory, timer · ${volumeSfx}%`}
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
          label="Ambient Music"
          desc={`Lobby and menus · ${volumeMusic}%`}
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
      <div className="t-h1" style={{ marginBottom: 18 }}>Gameplay</div>
      <SettingsGroup title="Behavior">
        <SettingsRow
          label="Show coordinates"
          desc="Row and column indices on board"
          control={<Toggle on={showCoordinates} onChange={setShowCoordinates} />}
        />
        <SettingsRow
          label="Highlight last move"
          desc="Visually mark the previous move"
          control={<Toggle on={highlightLastMove} onChange={setHighlightLastMove} />}
        />
        <SettingsRow
          label="Confirm resignation"
          desc="Show confirmation dialog before resigning"
          last
          control={<Toggle on={confirmResign} onChange={setConfirmResign} />}
        />
      </SettingsGroup>
    </div>
  );
}

function SettingsA11y(): React.ReactElement {
  const { reduceMotion, setReduceMotion } = useSettingsStore();

  return (
    <div>
      <div className="t-h1" style={{ marginBottom: 18 }}>Accessibility</div>
      <SettingsGroup title="Visual">
        <SettingsRow
          label="Reduce motion"
          desc="Disable complex animations and transitions"
          last
          control={<Toggle on={reduceMotion} onChange={setReduceMotion} />}
        />
      </SettingsGroup>
    </div>
  );
}

interface SettingsAccountProps {
  navigate: (screen: ScreenName) => void;
}

function SettingsAccount({ navigate }: SettingsAccountProps): React.ReactElement {
  const { session, profile, isGuest, guestName, signOut } = useUserStore();

  const handleSignOut = () => {
    void signOut();
    navigate('login');
  };

  if (isGuest) {
    const name = guestName ?? 'Guest';
    return (
      <div>
        <div className="t-h1" style={{ marginBottom: 18 }}>Account</div>
        <SettingsGroup title="Current Session">
          <SettingsRow
            label="Guest Mode"
            desc={`Playing as ${name}`}
            last
            control={
              <button className="btn sm primary" onClick={() => navigate('login')}>
                Sign In
              </button>
            }
          />
        </SettingsGroup>
      </div>
    );
  }

  const email = session?.email ?? '—';
  const displayName = profile?.displayName ?? '—';
  const rating = profile?.rating ?? '—';

  return (
    <div>
      <div className="t-h1" style={{ marginBottom: 18 }}>Account</div>
      <SettingsGroup title="Profile">
        <SettingsRow
          label="Email"
          desc={`${email} · verified`}
          control={<span className="t-mono" style={{ color: 'var(--fg-muted)' }}>{email}</span>}
        />
        <SettingsRow
          label="Display Name"
          control={<span className="t-mono">{displayName}</span>}
        />
        <SettingsRow
          label="ELO Rating"
          last
          control={<span className="t-mono">{rating}</span>}
        />
      </SettingsGroup>
      <SettingsGroup title="Session">
        <SettingsRow
          label="Sign Out"
          desc="Sign out of your account on this device"
          last
          control={
            <button className="btn sm" onClick={handleSignOut}>
              Sign Out
            </button>
          }
        />
      </SettingsGroup>
    </div>
  );
}

function SettingsApplication(): React.ReactElement {
  const { status, currentVersion, latestVersion, notes, progress, error, checkForUpdate, installUpdate } =
    useAppUpdater();

  return (
    <div>
      <div className="t-h1" style={{ marginBottom: 18 }}>Application</div>
      <SettingsGroup title="Version">
        <SettingsRow
          label="Installed version"
          desc={currentVersion ? `v${currentVersion}` : 'Reading…'}
          control={
            status === 'checking' ? (
              <span className="chip"><Icon name="spinner" size={11} /> Checking…</span>
            ) : status === 'up-to-date' ? (
              <span className="chip green"><Icon name="check" size={11} /> Up to date</span>
            ) : status === 'available' ? (
              <span className="chip blue">v{latestVersion} available</span>
            ) : status === 'downloading' ? (
              <span className="chip blue">Downloading{progress !== null ? ` · ${progress}%` : '…'}</span>
            ) : status === 'ready' ? (
              <span className="chip green">Restarting…</span>
            ) : (
              <span className="chip red">Check failed</span>
            )
          }
        />
        {status === 'available' && (
          <SettingsRow
            label={`Update to v${latestVersion}`}
            desc={notes ?? 'A new version is ready to install.'}
            last
            control={
              <button className="btn sm primary" onClick={() => void installUpdate()}>
                <Icon name="download" size={13} /> Install &amp; Restart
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
            label="Check for updates"
            desc={error ?? "You're running the latest version."}
            last
            control={
              <button className="btn sm" onClick={() => void checkForUpdate()}>
                Check again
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
  const { developerMode, setDeveloperMode } = useSettingsStore();

  return (
    <div>
      <div className="t-h1" style={{ marginBottom: 18 }}>Developer</div>
      <SettingsGroup title="Developer Mode">
        <SettingsRow
          label="Enable Developer Mode"
          desc="Enables advanced tools: custom Python agents, debug logs, and experimental engine features."
          control={<Toggle on={developerMode} onChange={setDeveloperMode} />}
        />
        {developerMode && (
          <div style={{ padding: '8px 18px 10px', borderBottom: '1px solid var(--border)' }}>
            <span className="chip amber" style={{ fontSize: 11 }}>
              Developer tools may impact runtime performance.
            </span>
          </div>
        )}
        {developerMode && (
          <SettingsRow
            label="Python Agents"
            desc="Load and test against external Python AI agents"
            last
            control={
              <button className="btn sm" onClick={() => navigate('developer-agents')}>
                Open
              </button>
            }
          />
        )}
        {!developerMode && (
          <SettingsRow
            label="Python Agents"
            desc="Enable developer mode to access this tool"
            last
            control={
              <button className="btn sm" disabled style={{ opacity: 0.4, cursor: 'not-allowed' }}>
                Open
              </button>
            }
          />
        )}
      </SettingsGroup>
    </div>
  );
}

export function ViewSettings({ navigate }: ViewSettingsProps): React.ReactElement {
  const [section, setSection] = React.useState<SectionKey>('appearance');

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
          Settings
        </div>
        {SECTIONS.map((s) => (
          <div
            key={s.k}
            onClick={() => setSection(s.k)}
            className={`nav-item ${section === s.k ? 'active' : ''}`}
          >
            <Icon name={s.icon} size={15} className="nav-icon" />
            <span>{s.label}</span>
          </div>
        ))}
      </div>

      {/* Content */}
      <div style={{ padding: 28, overflow: 'auto' }}>
        {section === 'appearance' && <SettingsAppearance />}
        {section === 'audio'      && <SettingsAudio />}
        {section === 'gameplay'   && <SettingsGameplay />}
        {section === 'a11y'       && <SettingsA11y />}
        {section === 'account'    && <SettingsAccount navigate={navigate} />}
        {section === 'application' && <SettingsApplication />}
        {section === 'developer'  && <SettingsDeveloper navigate={navigate} />}
      </div>
    </div>
  );
}
