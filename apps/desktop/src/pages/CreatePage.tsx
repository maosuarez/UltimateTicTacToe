import React from 'react';
import { Icon, RadioCard } from '../components/ui';
import { TIME_PRESETS, customTimeControl, formatTimeControl } from '@ultimate-tricki/game-core';
import type { ScreenName, TimeControl, TimeControlKey } from '@ultimate-tricki/types';
import { useGameStore } from '../stores/gameStore';
import { useUserStore } from '../stores/userStore';
import { useActiveMatchGuard, resumeIfActiveMatchExists } from '@/hooks/useActiveMatchGuard';
import { ActiveMatchBlockedModal } from '@/components/ui/ActiveMatchBlockedModal';
import { CreateShortcutsCard } from '@/components/create/CreateShortcutsCard';
import { RatedChoice } from '@/components/create/RatedChoice';
import { ProfileNameNotice } from '@/components/create/ProfileNameNotice';
import { useOnlineIdentity } from '@/hooks/useOnlineIdentity';
import { AI_AGENTS } from '@/config/aiAgents';

interface ViewCreateProps {
  navigate: (screen: ScreenName) => void;
  blueColor: string;
  playerName?: string;
  onCreateRoom?: (playerName: string, isPublic: boolean, hostElo: number, timeControl: TimeControl, rated?: boolean) => string;
}

type GameMode = 'local' | 'ai' | 'online' | 'private';
type AIDiff = 'easy' | 'med' | 'hard' | 'expert';
type Privacy = 'public' | 'private';

interface SectionProps {
  title: string;
  step: number;
  children: React.ReactNode;
}

interface Card2Props {
  /** Same for every card of the group. */
  group: string;
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  icon: string;
  title: string;
  desc: string;
  badge?: string;
}

interface SummaryRowProps {
  k: string;
  v: string;
}

// Saved templates were removed; drop what earlier versions left behind.
const LEGACY_TEMPLATE_KEYS = ['tricki_templates', 'tricki_web_templates'];

function Section({ title, step, children }: SectionProps): React.ReactElement {
  return (
    <section className="card" style={{ padding: 20 }} aria-labelledby={`create-step-${step}`}>
      <div className="row" style={{ marginBottom: 14 }}>
        <span style={{
          width: 22, height: 22, borderRadius: 999,
          background: 'var(--surface-2)', border: '1px solid var(--border-hi)',
          display: 'grid', placeItems: 'center',
          fontSize: 11, fontWeight: 700, color: 'var(--text-2)',
          fontFamily: 'var(--font-mono)',
        }}>{step}</span>
        <h2 id={`create-step-${step}`} className="t-h3">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function Grid4({ children, label }: { children: React.ReactNode; label: string }): React.ReactElement {
  return (
    <div role="radiogroup" aria-label={label} style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>{children}</div>
  );
}

function Card2({ group, active, disabled, onClick, icon, title, desc, badge }: Card2Props): React.ReactElement {
  return (
    <RadioCard
      name={group}
      label={`${title}, ${desc}${badge ? `, ${badge}` : ''}`}
      checked={active}
      disabled={disabled}
      onSelect={onClick}
      style={{
        padding: 14, borderRadius: 10,
        background: active ? 'rgba(59,130,246,.10)' : 'var(--surface-2)',
        border: active ? '1px solid var(--blue)' : '1px solid var(--border)',
        cursor: 'default',
        opacity: disabled ? 0.4 : 1,
        transition: 'all var(--t-fast) var(--ease)',
      }}
    >
      <Icon name={icon} size={18} style={{ color: active ? 'var(--blue-text)' : 'var(--text-2)', marginBottom: 10 }} />
      <div style={{ fontSize: 13, fontWeight: 700 }}>{title}</div>
      <div className="t-cap" style={{ marginTop: 2 }}>{desc}</div>
      {badge && (
        <span className="chip blue" style={{ position: 'absolute', top: 10, right: 10, fontSize: 9, padding: '1px 6px', background: 'var(--surface-2)' }}>{badge}</span>
      )}
      {active && !badge && (
        <div aria-hidden="true" style={{ position: 'absolute', top: 10, right: 10, width: 16, height: 16, borderRadius: '50%', background: 'var(--blue-fill)', display: 'grid', placeItems: 'center' }}>
          <Icon name="check" size={11} style={{ color: '#fff' }} />
        </div>
      )}
    </RadioCard>
  );
}

function SummaryRow({ k, v }: SummaryRowProps): React.ReactElement {
  return (
    <div className="row" style={{ fontSize: 13 }}>
      <span className="muted">{k}</span><div className="spacer"/>
      <span style={{ fontWeight: 600 }}>{v}</span>
    </div>
  );
}

export function ViewCreate({ navigate, blueColor: _blueColor, playerName = 'Player', onCreateRoom }: ViewCreateProps): React.ReactElement {
  const { isBlocked, closeBlockedModal } = useActiveMatchGuard('create');
  const [mode, setMode] = React.useState<GameMode>('local');
  const [diff, setDiff] = React.useState<AIDiff>('easy');
  const [time, setTime] = React.useState<TimeControlKey>('blitz');
  const [customMinutes, setCustomMinutes] = React.useState(7);
  const [customIncrement, setCustomIncrement] = React.useState(4);
  const [_privacy, setPrivacy] = React.useState<Privacy>('public');
  // Private rooms only; casual unless the host says otherwise.
  const [rated, setRated] = React.useState(false);
  const startLocalGame = useGameStore((s) => s.startLocalGame);
  const startAiGame = useGameStore((s) => s.startAiGame);
  const identity = useOnlineIdentity();
  // Guests have no profile and are never rated; 0 hides the rating in the room list.
  const hostRating = useUserStore((s) => s.profile?.rating ?? 0);

  React.useEffect(() => {
    if (mode === 'private') setPrivacy('private');
    else setPrivacy('public');
  }, [mode]);

  React.useEffect(() => {
    try {
      for (const key of LEGACY_TEMPLATE_KEYS) localStorage.removeItem(key);
    } catch {
      // Storage unavailable — nothing to clean up.
    }
  }, []);

  const timeControl = time === 'custom' ? customTimeControl(customMinutes, customIncrement) : TIME_PRESETS[time];

  const handleCreate = async (): Promise<void> => {
    const myName = playerName.trim() || 'Player 1';
    if (mode === 'local') {
      startLocalGame(myName, 'Player 2', timeControl);
      navigate('game');
    } else if (mode === 'ai') {
      const agent = diff === 'expert' ? AI_AGENTS.hard : AI_AGENTS[diff];
      startAiGame(myName, agent.id, timeControl);
      navigate('game');
    } else if (mode === 'online' && onCreateRoom) {
      if (await resumeIfActiveMatchExists()) {
        navigate('game');
        return;
      }
      onCreateRoom(playerName, true, hostRating, timeControl);
      navigate('lobby');
    } else if (mode === 'private' && onCreateRoom) {
      if (await resumeIfActiveMatchExists()) {
        navigate('game');
        return;
      }
      onCreateRoom(playerName, false, hostRating, timeControl, rated);
      navigate('lobby');
    }
  };

  const modeLabel = mode === 'online' ? 'Online · Rated' : mode === 'ai' ? 'vs AI' : mode === 'local' ? 'Local' : rated ? 'Private · Rated' : 'Private · Casual';
  const diffLabel = diff === 'easy' ? 'Easy' : diff === 'med' ? 'Medium' : diff === 'hard' ? 'Hard' : 'Expert';
  const timeLabel = timeControl.unlimited ? 'No limit' : formatTimeControl(timeControl);

  const online = mode === 'online' || mode === 'private';
  // Online rooms carry the username to strangers, so they wait for the profile.
  const isDisabled = online && (!onCreateRoom || !identity.ready);
  const timeStep = mode === 'ai' ? 3 : 2;

  const handleCancel = (): void => navigate('home');

  // The listener reads the latest render's handlers through a ref, so it never
  // acts on stale mode/time/custom settings. While the blocked-match modal is
  // open it owns the keyboard (its own Esc closes it).
  const shortcutsRef = React.useRef({ handleCreate, handleCancel, isDisabled, isBlocked });
  shortcutsRef.current = { handleCreate, handleCancel, isDisabled, isBlocked };
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      const current = shortcutsRef.current;
      if (current.isBlocked || e.defaultPrevented || document.querySelector('[aria-modal="true"]')) return;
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
    <div className="fade-in" style={{ padding: 28, overflow: 'auto', height: '100%', position: 'relative' }}>
      <ActiveMatchBlockedModal
        isOpen={isBlocked}
        onClose={closeBlockedModal}
        navigate={navigate}
      />
      <div style={{ maxWidth: 1080, margin: '0 auto' }}>
      <div style={{ marginBottom: 24 }}>
        <button className="btn ghost sm" onClick={() => navigate('home')}><Icon name="arrow-l" size={14}/> Home</button>
        <h1 className="t-h1" style={{ marginTop: 12 }}>Create Game</h1>
        <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>Configure your match parameters.</div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 18 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* MODE */}
          <Section title="Game Mode" step={1}>
            <Grid4 label="Game Mode">
              <Card2 group="mode" active={mode === 'local'} onClick={() => setMode('local')} icon="users" title="Local" desc="2 players on the same device" />
              <Card2 group="mode" active={mode === 'ai'} onClick={() => setMode('ai')} icon="cpu" title="Against AI" desc="Challenge the engine" badge="Beta" />
              <Card2 group="mode" active={mode === 'online'} onClick={() => setMode('online')} icon="globe" title="Online" desc="Online multiplayer" badge="Beta" />
              <Card2 group="mode" active={mode === 'private'} onClick={() => setMode('private')} icon="lock" title="Private Room" desc="With invite code" />
            </Grid4>
          </Section>

          {/* DIFFICULTY (AI only) */}
          {mode === 'ai' && (
            <Section title="AI Difficulty" step={2}>
              <Grid4 label="AI Difficulty">
                <Card2 group="difficulty" active={diff === 'easy'} onClick={() => setDiff('easy')} icon="star" title="Easy" desc={AI_AGENTS.easy.desc} />
                <Card2 group="difficulty" active={diff === 'med'} onClick={() => setDiff('med')} icon="star" title="Medium" desc={AI_AGENTS.med.desc} />
                <Card2 group="difficulty" active={diff === 'hard'} onClick={() => setDiff('hard')} icon="star" title="Hard" desc={AI_AGENTS.hard.desc} />
                <Card2 group="difficulty" active={diff === 'expert'} disabled onClick={() => setDiff('expert')} icon="sparkle" title="Expert" desc="Monte Carlo Tree Search" badge="Coming Soon" />
              </Grid4>
            </Section>
          )}

          {/* TIME */}
          <Section title="Time Control" step={timeStep}>
            <Grid4 label="Time Control">
              <Card2 group="time" active={time === 'none'} onClick={() => setTime('none')} icon="clock" title="No Limit" desc="Casual / analysis" />
              <Card2 group="time" active={time === 'blitz'} onClick={() => setTime('blitz')} icon="bolt" title="Blitz" desc="5 min + 3 s/move" />
              <Card2 group="time" active={time === 'rapid'} onClick={() => setTime('rapid')} icon="clock" title="Rapid" desc="10 min + 5 s/move" />
              <Card2 group="time" active={time === 'custom'} onClick={() => setTime('custom')} icon="settings" title="Custom" desc="Define parameters" />
            </Grid4>
            {time === 'custom' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
                <div>
                  <label htmlFor="create-minutes" className="t-cap" style={{ marginBottom: 4, display: 'block' }}>Base minutes</label>
                  <input id="create-minutes" className="input mono" value={customMinutes} onChange={e => setCustomMinutes(Math.min(60, Math.max(1, parseInt(e.target.value) || 1)))} type="number" min="1" max="60" />
                </div>
                <div>
                  <label htmlFor="create-increment" className="t-cap" style={{ marginBottom: 4, display: 'block' }}>Increment per move (s)</label>
                  <input id="create-increment" className="input mono" value={customIncrement} onChange={e => setCustomIncrement(Math.min(60, Math.max(0, parseInt(e.target.value) || 0)))} type="number" min="0" max="60" />
                </div>
              </div>
            )}
          </Section>

          {mode === 'private' && <RatedChoice rated={rated} onChange={setRated} />}
        </div>

        {/* Sidebar Panel */}
        <div style={{ position: 'sticky', top: 0 }}>
          {/* Summary */}
          <div className="card" style={{ padding: 18 }}>
            <div className="t-tag" style={{ marginBottom: 10 }}>Summary</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
              <SummaryRow k="Mode" v={modeLabel} />
              {mode === 'ai' && <SummaryRow k="Difficulty" v={diffLabel} />}
              <SummaryRow k="Time" v={timeLabel} />
              <SummaryRow k="Rating Impact" v={mode === 'online' || (mode === 'private' && rated) ? 'Yes, depends on both ratings' : mode === 'private' ? 'No, ratings stay the same' : 'No'} />
              <SummaryRow k="Spectators" v="Allowed" />
            </div>
            <button
              className="btn primary lg"
              style={{ width: '100%' }}
              onClick={handleCreate}
              disabled={isDisabled}
            >
              <Icon name="play" size={14}/>
              {mode === 'online' ? 'Create Public Room' : mode === 'private' ? 'Create Private Room' : mode === 'ai' ? `Play against ${diff === 'expert' ? AI_AGENTS.hard.name : AI_AGENTS[diff].name}` : 'Start Local Game'}
            </button>
            {online && <ProfileNameNotice identity={identity} />}
          </div>

          <CreateShortcutsCard onCreate={() => void handleCreate()} onCancel={handleCancel} createDisabled={isDisabled} />
        </div>
      </div>
      </div>
    </div>
  );
}
