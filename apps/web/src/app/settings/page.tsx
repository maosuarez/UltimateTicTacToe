'use client';

// Ported from apps/desktop/src/pages/SettingsPage.tsx (ViewSettings) — same
// Appearance / Audio / Gameplay / Accessibility / Account / Developer tabs,
// backed by the same settingsStore shape. The Developer tab drops the Python
// Agents launcher: that tooling is desktop-only (native process management),
// so web only exposes the Developer Mode toggle itself.

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/ui';
import { OAuthButtons } from '@/components/auth/OAuthButtons';
import { useSettingsStore } from '@/stores/settingsStore';
import { useUserStore } from '@/stores/userStore';
import { UsernameEditor } from '@/components/profile/UsernameEditor';
import { useAuthSession } from '@/hooks/useAuthSession';
import { usePlayerName } from '@/hooks/usePlayerName';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useLatestRelease, detectPlatform } from '@/hooks/useLatestRelease';
import { useRecordDownload } from '@/hooks/useRecordDownload';
import { PLATFORM_LABELS } from '@/utils/desktopRelease';

type SectionKey = 'appearance' | 'audio' | 'gameplay' | 'a11y' | 'account' | 'application' | 'developer';

interface SectionDef {
  k: SectionKey;
  icon: string;
  label: string;
}

const SECTIONS: SectionDef[] = [
  { k: 'appearance', icon: 'palette', label: 'Appearance' },
  { k: 'audio', icon: 'volume', label: 'Audio' },
  { k: 'gameplay', icon: 'gamepad', label: 'Gameplay' },
  { k: 'a11y', icon: 'accessibility', label: 'Accessibility' },
  { k: 'account', icon: 'user', label: 'Account' },
  { k: 'application', icon: 'download', label: 'Application' },
  { k: 'developer', icon: 'cpu', label: 'Developer' },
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
      className="row"
      style={{ padding: 'calc(var(--density-pad) + 2px) 18px', borderBottom: last ? 'none' : '1px solid var(--border)', gap: 'var(--density-gap)' }}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13.5, fontWeight: 600 }}>{label}</div>
        {desc && <div className="t-cap" style={{ marginTop: 2 }}>{desc}</div>}
      </div>
      {control}
    </div>
  );
}

function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }): React.ReactElement {
  return <div className={`switch ${on ? 'on' : ''}`} onClick={() => onChange(!on)} />;
}

const COLORS_X = ['#3B82F6', '#06B6D4', '#8B5CF6', '#22C55E'] as const;
const COLORS_O = ['#EF4444', '#F59E0B', '#EC4899', '#71717A'] as const;

type ThemeValue = 'dark' | 'light' | 'system';
type DensityValue = 'compact' | 'comfortable' | 'spacious';

function SettingsAppearance(): React.ReactElement {
  const { t } = useTranslation();
  const { theme, density, language, colorX, colorO, setTheme, setDensity, setLanguage, setColorX, setColorO } =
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
  const languageOptions: { v: 'en' | 'es'; label: string }[] = [
    { v: 'en', label: t('settings.appearance.languages.en') },
    { v: 'es', label: t('settings.appearance.languages.es') },
  ];

  return (
    <div>
      <div className="t-h1" style={{ marginBottom: 18 }}>Appearance</div>
      <SettingsGroup title="Theme">
        <SettingsRow
          label={t('settings.appearance.language')}
          desc={t('settings.appearance.languageDesc')}
          control={
            <div className="segmented-group">
              {languageOptions.map(({ v, label }) => (
                <button
                  key={v}
                  type="button"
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
          label="Mode"
          desc="Recommended: Dark"
          control={
            <div className="segmented-group">
              {themeOptions.map(({ v, label }) => (
                <button
                  key={v}
                  type="button"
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
          label="Density"
          desc="Spacing between UI elements"
          last
          control={
            <div className="segmented-group">
              {densityOptions.map(({ v, label }) => (
                <button
                  key={v}
                  type="button"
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
                    width: 22, height: 22, borderRadius: '50%', background: c,
                    boxShadow: c === colorX ? '0 0 0 2px var(--bg), 0 0 0 4px var(--text)' : 'none',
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
                    width: 22, height: 22, borderRadius: '50%', background: c,
                    boxShadow: c === colorO ? '0 0 0 2px var(--bg), 0 0 0 4px var(--text)' : 'none',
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
      <div className="t-h1" style={{ marginBottom: 10 }}>Audio</div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6, marginBottom: 18 }}>
        <span className="chip amber">Procedural audio · In development</span>
        <span className="t-cap">
          Sounds are synthesized in real time as placeholders. Recorded music and effects are coming in a future update;
          volume levels you set now will carry over.
        </span>
      </div>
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
              type="range" min={0} max={100} value={volumeMaster}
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
              type="range" min={0} max={100} value={volumeSfx}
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
              type="range" min={0} max={100} value={volumeMusic}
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
  const { showCoordinates, highlightLastMove, confirmResign, setShowCoordinates, setHighlightLastMove, setConfirmResign } =
    useSettingsStore();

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
        <div className="t-h1" style={{ marginBottom: 18 }}>Account</div>
        <SettingsGroup title="Current Session">
          <SettingsRow
            label="Guest Mode"
            desc={`Playing as ${playerName}`}
            last
            control={
              <button className="btn sm primary" onClick={handleSignOut}>
                Sign In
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

  const email = session.email;
  const rating = profile?.rating ?? '—';

  return (
    <div>
      <div className="t-h1" style={{ marginBottom: 18 }}>Account</div>
      <SettingsGroup title="Profile">
        <SettingsRow
          label="Email"
          desc={t(session.emailConfirmed ? 'settings.account.emailVerified' : 'settings.account.emailUnverified', { email })}
          control={<span className="t-mono" style={{ color: 'var(--fg-muted)' }}>{email}</span>}
        />
        {profile && (
          <SettingsRow
            label="Username"
            desc="Your unique handle and visible name. You can also sign in with it."
            control={<UsernameEditor username={profile.username} onSave={(name) => updateUsername(profile, name)} />}
          />
        )}
        <SettingsRow label="ELO Rating" last control={<span className="t-mono">{rating}</span>} />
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

function formatSize(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function SettingsApplication(): React.ReactElement {
  const { release, loading, error } = useLatestRelease();
  const recordDownload = useRecordDownload(release?.tagName ?? null);
  const platform = detectPlatform();

  const primary = release?.downloads.find((d) => d.platform === platform);
  const others = release?.downloads.filter((d) => d.platform !== platform) ?? [];

  return (
    <div>
      <div className="t-h1" style={{ marginBottom: 18 }}>Application</div>
      <SettingsGroup title="Desktop App">
        {loading && (
          <SettingsRow label="Latest version" desc="Checking…" last control={<span className="chip">…</span>} />
        )}
        {error && !loading && (
          <SettingsRow
            label="Latest version"
            desc="Could not reach the release server"
            last
            control={<span className="chip red">Error</span>}
          />
        )}
        {release && !loading && !error && (
          <>
            <SettingsRow
              label="Latest version"
              desc={`v${release.version} · ${new Date(release.publishedAt).toLocaleDateString()}`}
              control={<span className="chip green">Available</span>}
            />
            {primary && (
              <SettingsRow
                label={`Download for ${PLATFORM_LABELS[primary.platform] ?? primary.platform}`}
                desc={`${primary.name} · ${formatSize(primary.size)}`}
                control={
                  <a className="btn sm primary" href={primary.url} style={{ textDecoration: 'none' }} onClick={() => recordDownload(primary)}>
                    <Icon name="download" size={13} /> Download
                  </a>
                }
              />
            )}
            {others.map((d, i) => (
              <SettingsRow
                key={d.name}
                label={`${PLATFORM_LABELS[d.platform] ?? d.platform}`}
                desc={`${d.name} · ${formatSize(d.size)}`}
                last={i === others.length - 1}
                control={
                  <a className="btn sm ghost" href={d.url} style={{ textDecoration: 'none' }} onClick={() => recordDownload(d)}>
                    <Icon name="download" size={13} /> Download
                  </a>
                }
              />
            ))}
          </>
        )}
      </SettingsGroup>
    </div>
  );
}

function SettingsDeveloper(): React.ReactElement {
  const { developerMode, setDeveloperMode } = useSettingsStore();

  return (
    <div>
      <div className="t-h1" style={{ marginBottom: 18 }}>Developer</div>
      <SettingsGroup title="Developer Mode">
        <SettingsRow
          label="Enable Developer Mode"
          desc="Enables advanced tools and debug logs."
          last
          control={<Toggle on={developerMode} onChange={setDeveloperMode} />}
        />
        {developerMode && (
          <div style={{ padding: '8px 18px 10px', borderTop: '1px solid var(--border)' }}>
            <span className="chip amber" style={{ fontSize: 11 }}>
              Developer tools may impact runtime performance.
            </span>
          </div>
        )}
      </SettingsGroup>
    </div>
  );
}

export default function SettingsPage(): React.ReactElement {
  const [section, setSection] = useState<SectionKey>('appearance');

  // Deep link, e.g. /settings?section=application from the Home desktop banner.
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get('section');
    const match = SECTIONS.find((s) => s.k === requested);
    if (match !== undefined) setSection(match.k);
  }, []);

  return (
    <div
      className="fade-in"
      style={{ display: 'grid', gridTemplateColumns: '220px 1fr', height: '100%', overflow: 'hidden' }}
    >
      <div style={{ background: 'var(--surface)', borderRight: '1px solid var(--border)', padding: 16, overflow: 'auto' }}>
        <div className="t-tag" style={{ padding: '4px 10px', marginBottom: 8 }}>Settings</div>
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

      <div style={{ padding: 28, overflow: 'auto' }}>
        {section === 'appearance' && <SettingsAppearance />}
        {section === 'audio' && <SettingsAudio />}
        {section === 'gameplay' && <SettingsGameplay />}
        {section === 'a11y' && <SettingsA11y />}
        {section === 'account' && <SettingsAccount />}
        {section === 'application' && <SettingsApplication />}
        {section === 'developer' && <SettingsDeveloper />}
      </div>
    </div>
  );
}
