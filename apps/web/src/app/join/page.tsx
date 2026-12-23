'use client';

// Ported from apps/desktop/src/pages/JoinPage.tsx (ViewJoin) — same 6-cell
// split code input, category filters, host search, and live public-room
// table backed by a real-time Supabase subscription (supabaseService.rooms).

import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/ui';
import { PublicRooms } from '@/components/join/PublicRooms';
import { useOnlineGame } from '@/hooks/useOnlineGame';
import { usePlayerIdentity } from '@/hooks/usePlayerName';
import { ProfileNameNotice } from '@/components/create/ProfileNameNotice';
import { useActiveMatchGuard, resumeIfActiveMatchExists } from '@/hooks/useActiveMatchGuard';
import { ActiveMatchBlockedModal } from '@/components/ui/ActiveMatchBlockedModal';

const VALID_CHAR_RE = /^[A-HJ-NP-Z2-9]$/;

interface CodeInputProps {
  value: string;
  onChange: (code: string) => void;
}

function CodeInput({ value, onChange }: CodeInputProps): React.ReactElement {
  const { t } = useTranslation();
  const refs = [
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
  ] as const;

  const chars = Array.from({ length: 6 }, (_, i) => value[i] ?? '');
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);

  function focusCell(index: number): void {
    if (index >= 0 && index < 6) refs[index].current?.focus();
  }

  function updateChars(next: string[]): void {
    onChange(next.join(''));
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>): void {
    if (e.key === 'Backspace') {
      const next = [...chars];
      if (chars[index] !== '') {
        next[index] = '';
        updateChars(next);
      } else if (index > 0) {
        next[index - 1] = '';
        updateChars(next);
        focusCell(index - 1);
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
    focusCell(Math.min(valid.length, 5));
  }

  function cellStyle(index: number): React.CSSProperties {
    const isFocused = focusedIndex === index;
    return {
      width: 52, minWidth: 0, flexShrink: 1, height: 60,
      background: 'var(--surface-2)',
      border: isFocused ? '1px solid var(--blue)' : '1px solid var(--border)',
      boxShadow: isFocused ? '0 0 0 3px var(--blue-dim)' : 'none',
      borderRadius: 'var(--r-md)',
      fontFamily: 'var(--font-mono)',
      fontSize: 24, fontWeight: 700, color: 'var(--text)',
      textAlign: 'center', caretColor: 'transparent', cursor: 'text', outline: 'none', padding: 0,
      transition: 'border-color 100ms, box-shadow 100ms',
    };
  }

  function renderCell(i: number): React.ReactElement {
    return (
      <input
        key={i}
        ref={refs[i]}
        value={chars[i]}
        maxLength={2}
        aria-label={t('join.codeCharacter', { position: i + 1 })}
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
    <div role="group" aria-label={t('join.privateRoomCode')} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      {([0, 1, 2] as const).map(renderCell)}
      <span style={{ color: 'var(--text-3)', fontSize: 20, fontWeight: 700, lineHeight: 1, userSelect: 'none', paddingBottom: 2, fontFamily: 'var(--font-mono)' }}>—</span>
      {([3, 4, 5] as const).map(renderCell)}
    </div>
  );
}

export default function JoinPage(): React.ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const { isBlocked, closeBlockedModal } = useActiveMatchGuard();
  const { joinRoom } = useOnlineGame(() => {});
  const { name: playerName, status: nameStatus, retry: retryName } = usePlayerIdentity();
  const nameReady = nameStatus === 'ready';
  const [joinCode, setJoinCode] = useState('');

  const handleJoinCode = async (): Promise<void> => {
    if (!nameReady) return;
    if (await resumeIfActiveMatchExists()) {
      router.push('/play');
      return;
    }
    joinRoom(joinCode, playerName);
    router.push('/lobby');
  };

  const handleJoinRoom = async (code: string): Promise<void> => {
    if (!nameReady) return;
    if (await resumeIfActiveMatchExists()) {
      router.push('/play');
      return;
    }
    joinRoom(code, playerName);
    router.push('/lobby');
  };

  return (
    <div className="fade-in page-pad" style={{ overflow: 'auto', height: '100%', position: 'relative' }}>
      <ActiveMatchBlockedModal isOpen={isBlocked} onClose={closeBlockedModal} />
      <div className="row wide-only" style={{ marginBottom: 18 }}>
        <button className="btn ghost sm" onClick={() => router.push('/')}><Icon name="arrow-l" size={14} /> {t('nav.home')}</button>
        <div className="spacer" />
        <button className="btn primary" onClick={() => router.push('/create')}><Icon name="plus" size={14} /> {t('nav.createGame')}</button>
      </div>
      <h1 className="t-h1" style={{ marginBottom: 4 }}>{t('join.title')}</h1>
      <div className="muted" style={{ fontSize: 13, marginBottom: 22 }}>{t('join.subtitle')}</div>

      <div className="card" style={{ padding: 20, marginBottom: 18 }}>
        <div className="t-tag" style={{ marginBottom: 12 }}>{t('join.privateRoomCode')}</div>
        <CodeInput
          value={joinCode.replace(/-/g, '')}
          onChange={(raw) => setJoinCode(raw.length > 3 ? `${raw.slice(0, 3)}-${raw.slice(3)}` : raw)}
        />
        <div className="row wrap" style={{ marginTop: 14, gap: 10 }}>
          <button className="btn primary lg" disabled={joinCode.length < 7 || !nameReady} onClick={handleJoinCode}>
            {t('join.join')} <Icon name="arrow-r" size={14} />
          </button>
          <span className="t-cap">{t('join.pasteHint')}</span>
        </div>
        <ProfileNameNotice status={nameStatus} onRetry={retryName} />
      </div>

      <PublicRooms nameReady={nameReady} onJoin={(code) => void handleJoinRoom(code)} />
    </div>
  );
}
