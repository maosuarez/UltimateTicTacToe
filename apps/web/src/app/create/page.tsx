'use client';

// Ported from apps/desktop/src/pages/CreatePage.tsx (ViewCreate) — same
// step-based Game Mode / Time Control cards, sticky Summary panel and keyboard
// shortcuts. Web has no AI opponent (see the ai-engine spec's
// "AI Availability by Platform"), so that mode card is shown but disabled here instead of the
// difficulty step desktop renders for it. Online and Private Room are fully
// wired to web's real room service, same as desktop's.

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { TIME_PRESETS, customTimeControl, formatTimeControl } from '@ultimate-tricki/game-core';
import type { TimeControlKey } from '@ultimate-tricki/types';
import { Icon, RadioCard } from '@/components/ui';
import { CreateShortcutsCard } from '@/components/create/CreateShortcutsCard';
import { RatedChoice } from '@/components/create/RatedChoice';
import { useGameStore } from '@/stores/gameStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useUserStore } from '@/stores/userStore';
import { useOnlineGame } from '@/hooks/useOnlineGame';
import { usePlayerIdentity } from '@/hooks/usePlayerName';
import { ProfileNameNotice } from '@/components/create/ProfileNameNotice';
import { useActiveMatchGuard, resumeIfActiveMatchExists } from '@/hooks/useActiveMatchGuard';
import { ActiveMatchBlockedModal } from '@/components/ui/ActiveMatchBlockedModal';

type GameMode = 'local' | 'ai' | 'online' | 'private';

// Saved templates were removed; drop what earlier versions left behind.
const LEGACY_TEMPLATE_KEYS = ['tricki_templates', 'tricki_web_templates'];

function Section({ title, step, children }: { title: string; step: number; children: React.ReactNode }): React.ReactElement {
  return (
    <div className="card create-section" style={{ padding: 20 }}>
      <div className="row" style={{ marginBottom: 14 }}>
        <span style={{
          width: 22, height: 22, borderRadius: 999, background: 'var(--surface-2)', border: '1px solid var(--border-hi)',
          display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 700, color: 'var(--text-2)', fontFamily: 'var(--font-mono)',
        }}>{step}</span>
        <span className="t-h3">{title}</span>
      </div>
      {children}
    </div>
  );
}

function Grid4({ label, children }: { label: string; children: React.ReactNode }): React.ReactElement {
  return <div role="radiogroup" aria-label={label} className="grid-4" style={{ gap: 10 }}>{children}</div>;
}

function Card2({ name, active, onClick, icon, title, desc, badge, disabled }: {
  name: string; active: boolean; onClick: () => void; icon: string; title: string; desc: string; badge?: string; disabled?: boolean;
}): React.ReactElement {
  return (
    <RadioCard
      name={name}
      checked={active}
      disabled={disabled}
      onSelect={onClick}
      label={`${title}, ${badge ?? desc}`}
      className={`option-card${disabled ? ' wide-only' : ''}`}
      style={{
        padding: 14, borderRadius: 10,
        background: active ? 'rgba(59,130,246,.10)' : 'var(--surface-2)',
        border: active ? '1px solid var(--blue)' : '1px solid var(--border)',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.4 : 1,
        pointerEvents: disabled ? 'none' : 'auto',
        transition: 'all var(--t-fast) var(--ease)',
      }}
    >
      <Icon name={icon} size={18} style={{ color: active ? 'var(--blue-text)' : 'var(--text-2)', marginBottom: 10 }} />
      <div style={{ fontSize: 13, fontWeight: 700 }}>{title}</div>
      <div className="t-cap" style={{ marginTop: 2 }}>{desc}</div>
      {badge && (
        <span className="chip blue" style={{ position: 'absolute', top: 10, right: 10, fontSize: 9, padding: '1px 6px' }}>{badge}</span>
      )}
      {active && !badge && (
        <div style={{ position: 'absolute', top: 10, right: 10, width: 16, height: 16, borderRadius: '50%', background: 'var(--blue)', display: 'grid', placeItems: 'center' }}>
          <Icon name="check" size={11} style={{ color: '#fff' }} />
        </div>
      )}
    </RadioCard>
  );
}

function SummaryRow({ k, v }: { k: string; v: string }): React.ReactElement {
  return (
    <div className="row" style={{ fontSize: 13 }}>
      <span className="muted">{k}</span><div className="spacer" />
      <span style={{ fontWeight: 600 }}>{v}</span>
    </div>
  );
}

export default function CreatePage(): React.ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const { isBlocked, closeBlockedModal } = useActiveMatchGuard();
  const { createRoom } = useOnlineGame(() => {});
  const loadRating = useUserStore((s) => s.loadRating);
  const startLocalGame = useGameStore((s) => s.startLocalGame);
  const setLocalTimeControl = useSettingsStore((s) => s.setLocalTimeControl);

  const { name: playerName, status: nameStatus, retry: retryName } = usePlayerIdentity();
  const [mode, setMode] = useState<GameMode>('local');
  const [time, setTime] = useState<TimeControlKey>('blitz');
  const [customMinutes, setCustomMinutes] = useState(7);
  const [customIncrement, setCustomIncrement] = useState(4);
  // Private rooms only; casual unless the host says otherwise.
  const [rated, setRated] = useState(false);

  useEffect(() => {
    try {
      for (const key of LEGACY_TEMPLATE_KEYS) localStorage.removeItem(key);
    } catch {
      // Storage unavailable — nothing to clean up.
    }
  }, []);

  const timeControl = time === 'custom' ? customTimeControl(customMinutes, customIncrement) : TIME_PRESETS[time];

  const handleCreate = async (): Promise<void> => {
    const myName = playerName;
    if (mode === 'local') {
      setLocalTimeControl(timeControl);
      startLocalGame(myName, t('game.player2'), timeControl);
      router.push('/play');
    } else if (mode === 'online') {
      if (await resumeIfActiveMatchExists()) {
        router.push('/play');
        return;
      }
      createRoom(myName, true, (await loadRating()) ?? 0, timeControl);
      router.push('/lobby');
    } else if (mode === 'private') {
      if (await resumeIfActiveMatchExists()) {
        router.push('/play');
        return;
      }
      createRoom(myName, false, (await loadRating()) ?? 0, timeControl, rated);
      router.push('/lobby');
    }
  };

  const modeLabel = mode === 'online'
    ? t('create.modeLabels.onlinePublic')
    : mode === 'local'
      ? t('create.modeLabels.local')
      : mode === 'private'
        ? t('create.modeLabels.private')
        : t('create.modeLabels.ai');
  const timeLabel = timeControl.unlimited ? t('create.times.none') : formatTimeControl(timeControl);

  // Online rooms carry the username to strangers, so they wait for the profile.
  const isDisabled = mode !== 'local' && nameStatus !== 'ready';
  const handleCancel = (): void => router.push('/');

  // The listener reads the latest render's handlers through a ref, so it never
  // acts on stale mode/time/custom settings. While the blocked-match modal is
  // open it owns the keyboard (its own Esc closes it).
  const shortcutsRef = useRef({ handleCreate, handleCancel, isDisabled, isBlocked });
  shortcutsRef.current = { handleCreate, handleCancel, isDisabled, isBlocked };
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      const current = shortcutsRef.current;
      if (current.isBlocked) return;
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (!current.isDisabled) void current.handleCreate();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        current.handleCancel();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="fade-in page-pad" style={{ overflow: 'auto', height: '100%', position: 'relative' }}>
      <ActiveMatchBlockedModal isOpen={isBlocked} onClose={closeBlockedModal} />
      <div style={{ maxWidth: 1080, margin: '0 auto' }}>
        <div style={{ marginBottom: 24 }}>
          <button className="btn ghost sm wide-only" onClick={() => router.push('/')}><Icon name="arrow-l" size={14} /> {t('nav.home')}</button>
          <h1 className="t-h1" style={{ marginTop: 12 }}>{t('create.title')}</h1>
          <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>{t('create.subtitle')}</div>
        </div>

        <div className="split create-view" style={{ gap: 18 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Section title={t('create.gameMode')} step={1}>
              <Grid4 label={t('create.gameMode')}>
                <Card2 name="mode" active={mode === 'local'} onClick={() => setMode('local')} icon="users" title={t('create.modes.local')} desc={t('create.modes.localDesc')} />
                <Card2 name="mode" active={false} onClick={() => {}} icon="cpu" title={t('create.modes.ai')} desc={t('create.modes.aiDesc')} badge={t('create.modes.aiBadge')} disabled />
                <Card2 name="mode" active={mode === 'online'} onClick={() => setMode('online')} icon="globe" title={t('create.modes.online')} desc={t('create.modes.onlineDesc')} />
                <Card2 name="mode" active={mode === 'private'} onClick={() => setMode('private')} icon="lock" title={t('create.modes.private')} desc={t('create.modes.privateDesc')} />
              </Grid4>
            </Section>

            <Section title={t('create.timeControl')} step={2}>
              <Grid4 label={t('create.timeControl')}>
                <Card2 name="time" active={time === 'none'} onClick={() => setTime('none')} icon="clock" title={t('create.times.none')} desc={t('create.times.noneDesc')} />
                <Card2 name="time" active={time === 'blitz'} onClick={() => setTime('blitz')} icon="bolt" title={t('create.times.blitz')} desc={t('create.times.blitzDesc')} />
                <Card2 name="time" active={time === 'rapid'} onClick={() => setTime('rapid')} icon="clock" title={t('create.times.rapid')} desc={t('create.times.rapidDesc')} />
                <Card2 name="time" active={time === 'custom'} onClick={() => setTime('custom')} icon="settings" title={t('create.times.custom')} desc={t('create.times.customDesc')} />
              </Grid4>
              {time === 'custom' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
                  <div>
                    <div className="t-cap" style={{ marginBottom: 4 }}>{t('create.baseMinutes')}</div>
                    <input className="input mono" aria-label={t('create.baseMinutes')} value={customMinutes} onChange={(e) => setCustomMinutes(Math.min(60, Math.max(1, parseInt(e.target.value) || 1)))} type="number" min="1" max="60" />
                  </div>
                  <div>
                    <div className="t-cap" style={{ marginBottom: 4 }}>{t('create.incrementPerMove')}</div>
                    <input className="input mono" aria-label={t('create.incrementPerMove')} value={customIncrement} onChange={(e) => setCustomIncrement(Math.min(60, Math.max(0, parseInt(e.target.value) || 0)))} type="number" min="0" max="60" />
                  </div>
                </div>
              )}
            </Section>

            {mode === 'private' && <RatedChoice rated={rated} onChange={setRated} />}
          </div>

          <div className="create-summary" style={{ position: 'sticky', top: 0 }}>
            <div className="card" style={{ padding: 18 }}>
              <div className="t-tag wide-only" style={{ marginBottom: 10 }}>{t('create.summary')}</div>
              <div className="wide-only" style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
                <SummaryRow k={t('create.summaryMode')} v={modeLabel} />
                <SummaryRow k={t('create.summaryTime')} v={timeLabel} />
                <SummaryRow k={t('create.summaryRatingImpact')} v={mode === 'online' || (mode === 'private' && rated) ? t('create.yesRatingImpact') : mode === 'private' ? t('create.noRatingImpact') : t('create.no')} />
                <SummaryRow k={t('create.summarySpectators')} v={t('create.allowed')} />
              </div>
              <button className="btn primary lg" style={{ width: '100%' }} onClick={handleCreate} disabled={isDisabled}>
                <Icon name="play" size={14} />
                {mode === 'online' ? t('create.createPublicRoom') : mode === 'private' ? t('create.createPrivateRoom') : t('create.startLocalGame')}
              </button>
              {mode !== 'local' && <ProfileNameNotice status={nameStatus} onRetry={retryName} />}
            </div>

            <CreateShortcutsCard onCreate={() => void handleCreate()} onCancel={handleCancel} createDisabled={isDisabled} />
          </div>
        </div>
      </div>
    </div>
  );
}
