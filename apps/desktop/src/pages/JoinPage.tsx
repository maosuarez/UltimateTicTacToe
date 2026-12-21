import React from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../components/ui';
import type { ScreenName } from '@ultimate-tricki/types';
import { DEFAULT_PLAYER_NAME } from '@/utils/playerName';
import { PublicRooms } from '../components/join/PublicRooms';
import { useActiveMatchGuard, resumeIfActiveMatchExists } from '@/hooks/useActiveMatchGuard';
import { useOnlineIdentity } from '@/hooks/useOnlineIdentity';
import { ProfileNameNotice } from '@/components/create/ProfileNameNotice';
import { ActiveMatchBlockedModal } from '@/components/ui/ActiveMatchBlockedModal';

const VALID_CHAR_RE = /^[A-HJ-NP-Z2-9]$/;

interface CodeInputProps {
  value: string;
  onChange: (code: string) => void;
}

function CodeInput({ value, onChange }: CodeInputProps): React.ReactElement {
  const { t } = useTranslation();
  const refs = [
    React.useRef<HTMLInputElement>(null),
    React.useRef<HTMLInputElement>(null),
    React.useRef<HTMLInputElement>(null),
    React.useRef<HTMLInputElement>(null),
    React.useRef<HTMLInputElement>(null),
    React.useRef<HTMLInputElement>(null),
  ] as const;

  const chars = Array.from({ length: 6 }, (_, i) => value[i] ?? '');

  function focusCell(index: number): void {
    if (index >= 0 && index < 6) {
      refs[index].current?.focus();
    }
  }

  function updateChars(next: string[]): void {
    onChange(next.join(''));
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>): void {
    if (e.key === 'Backspace') {
      if (chars[index] !== '') {
        const next = [...chars];
        next[index] = '';
        updateChars(next);
      } else {
        const next = [...chars];
        if (index > 0) {
          next[index - 1] = '';
          updateChars(next);
          focusCell(index - 1);
        }
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft') {
      focusCell(index - 1);
      e.preventDefault();
    } else if (e.key === 'ArrowRight') {
      focusCell(index + 1);
      e.preventDefault();
    } else if (e.key === 'Delete') {
      const next = [...chars];
      next[index] = '';
      updateChars(next);
      e.preventDefault();
    }
  }

  function handleChange(index: number, e: React.ChangeEvent<HTMLInputElement>): void {
    const raw = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!raw) return;

    const incoming = raw.replace(chars[index], '').slice(-1);
    if (!incoming || !VALID_CHAR_RE.test(incoming)) return;

    const next = [...chars];
    next[index] = incoming;
    updateChars(next);
    focusCell(index + 1);
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>): void {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').toUpperCase().replace(/-/g, '');
    const valid = pasted.split('').filter((c) => VALID_CHAR_RE.test(c)).slice(0, 6);
    const next = Array.from({ length: 6 }, (_, i) => valid[i] ?? '');
    updateChars(next);
    const lastFilled = valid.length - 1;
    focusCell(Math.min(lastFilled + 1, 5));
  }

  const [focusedIndex, setFocusedIndex] = React.useState<number | null>(null);

  function cellStyle(index: number): React.CSSProperties {
    const isFocused = focusedIndex === index;
    return {
      width: 52,
      height: 60,
      background: 'var(--surface-2)',
      border: isFocused ? '1px solid var(--blue, #3B82F6)' : '1px solid var(--border)',
      boxShadow: isFocused ? '0 0 0 3px var(--blue-dim, rgba(59,130,246,.14))' : 'none',
      borderRadius: 'var(--r-md, 10px)',
      fontFamily: 'var(--font-mono, "JetBrains Mono", monospace)',
      fontSize: 24,
      fontWeight: 700,
      color: 'var(--text)',
      textAlign: 'center',
      caretColor: 'transparent',
      cursor: 'text',
      outline: 'none',
      padding: 0,
      transition: 'border-color 100ms, box-shadow 100ms',
    };
  }

  function renderCell(i: number): React.ReactElement {
    return (
      <input
        key={i}
        ref={refs[i]}
        value={chars[i]}
        aria-label={t('a11y.codeCharacter', { position: i + 1 })}
        maxLength={2}
        onKeyDown={(e) => handleKeyDown(i, e)}
        onChange={(e) => handleChange(i, e)}
        onPaste={handlePaste}
        onFocus={(e) => { setFocusedIndex(i); e.target.select(); }}
        onBlur={() => setFocusedIndex(null)}
        style={cellStyle(i)}
        onMouseDown={(e) => { e.preventDefault(); refs[i].current?.focus(); }}
      />
    );
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      {([0, 1, 2] as const).map(renderCell)}
      <span style={{
        color: 'var(--text-3)',
        fontSize: 20,
        fontWeight: 700,
        lineHeight: 1,
        userSelect: 'none',
        paddingBottom: 2,
        fontFamily: 'var(--font-mono, "JetBrains Mono", monospace)',
      }}>—</span>
      {([3, 4, 5] as const).map(renderCell)}
    </div>
  );
}

interface ViewJoinProps {
  navigate: (screen: ScreenName) => void;
  blueColor: string;
  redColor: string;
  playerName?: string;
  onJoinRoom?: (code: string, playerName: string) => void;
}

export function ViewJoin({ navigate, blueColor: _blueColor, redColor: _redColor, playerName = DEFAULT_PLAYER_NAME, onJoinRoom }: ViewJoinProps): React.ReactElement {
  const { t } = useTranslation();
  const { isBlocked, closeBlockedModal } = useActiveMatchGuard('join');
  const identity = useOnlineIdentity();
  const [joinCode, setJoinCode] = React.useState('');

  async function handleJoinCode(): Promise<void> {
    if (!identity.ready) return;
    if (await resumeIfActiveMatchExists()) {
      navigate('game');
      return;
    }
    onJoinRoom?.(joinCode, playerName);
    navigate('lobby');
  }

  async function handleJoinRoom(code: string): Promise<void> {
    if (!identity.ready) return;
    if (await resumeIfActiveMatchExists()) {
      navigate('game');
      return;
    }
    onJoinRoom?.(code, playerName);
    navigate('lobby');
  }

  return (
    <div className="fade-in" style={{ padding: 28, overflow: 'auto', height: '100%', position: 'relative' }}>
      <ActiveMatchBlockedModal
        isOpen={isBlocked}
        onClose={closeBlockedModal}
        navigate={navigate}
      />
      <div className="row" style={{ marginBottom: 18 }}>
        <button className="btn ghost sm" onClick={() => navigate('home')}><Icon name="arrow-l" size={14}/> {t('nav.home')}</button>
        <div className="spacer"/>
        <button className="btn primary" onClick={() => navigate('create')}><Icon name="plus" size={14}/> {t('nav.createGame')}</button>
      </div>
      <h1 className="t-h1" style={{ marginBottom: 4 }}>{t('join.title')}</h1>
      <div className="muted" style={{ fontSize: 13, marginBottom: 22 }}>{t('join.subtitle')}</div>

      {/* Code joiner */}
      <div className="card" style={{ padding: 20, marginBottom: 18 }}>
        <div className="t-tag" style={{ marginBottom: 12 }}>{t('join.privateRoomCode')}</div>
        <CodeInput
          value={joinCode.replace(/-/g, '')}
          onChange={(raw) => {
            const withDash = raw.length > 3 ? raw.slice(0, 3) + '-' + raw.slice(3) : raw;
            setJoinCode(withDash);
          }}
        />
        <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            className="btn primary lg"
            disabled={joinCode.length < 7 || !onJoinRoom || !identity.ready}
            onClick={() => { void handleJoinCode(); }}
          >
            {t('join.join')} <Icon name="arrow-r" size={14}/>
          </button>
          <span className="t-cap">{t('join.pasteHint')}</span>
        </div>
        <ProfileNameNotice identity={identity} />
      </div>

      <PublicRooms navigate={navigate} joinReady={identity.ready} onJoin={(code) => { void handleJoinRoom(code); }} />
    </div>
  );
}
