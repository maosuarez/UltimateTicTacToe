'use client';

// Ported from apps/desktop/src/pages/JoinPage.tsx (ViewJoin) — same 6-cell
// split code input, category filters, host search, and live public-room
// table backed by a real-time Supabase subscription (supabaseService.rooms).

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Icon, Avatar } from '@/components/ui';
import { supabaseService, type RoomListing } from '@/services/supabase.service';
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

type FilterKey = 'all' | 'blitz' | 'rapid' | 'ranked';

function useFilters(t: TFunction): [FilterKey, string][] {
  return [
    ['all', t('join.filters.all')],
    ['blitz', t('join.filters.blitz')],
    ['rapid', t('join.filters.rapid')],
    ['ranked', t('join.filters.ranked')],
  ];
}

function timeControlLabel(t: TFunction, key: string): string {
  const labels: Record<string, string> = {
    none: t('join.timeControls.none'),
    blitz: t('join.timeControls.blitz'),
    rapid: t('join.timeControls.rapid'),
    custom: t('join.timeControls.custom'),
  };
  return labels[key] ?? key;
}

function relativeTime(t: TFunction, isoStr: string): string {
  const diffMs = Date.now() - new Date(isoStr).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return t('join.now');
  if (mins === 1) return t('join.oneMinAgo');
  return t('join.minAgo', { count: mins });
}

export default function JoinPage(): React.ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const { isBlocked, closeBlockedModal } = useActiveMatchGuard();
  const { joinRoom } = useOnlineGame(() => {});
  const { name: playerName, status: nameStatus, retry: retryName } = usePlayerIdentity();
  const nameReady = nameStatus === 'ready';
  const FILTERS = useFilters(t);
  const [filter, setFilter] = useState<FilterKey>('all');
  const [joinCode, setJoinCode] = useState('');
  const [search, setSearch] = useState('');
  const [rooms, setRooms] = useState<RoomListing[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void supabaseService.rooms.listWaiting().then((data) => {
      // Keep rooms realtime delivered before the initial fetch resolved.
      setRooms((prev) => [...prev.filter((r) => !data.some((d) => d.id === r.id)), ...data]);
      setLoading(false);
    }).catch(() => {
      setLoading(false);
    });

    // Upsert by id: an insert can race the initial listWaiting, and an update
    // can arrive for a room this client never listed.
    const upsert = (r: RoomListing): void =>
      setRooms((prev) => [r, ...prev.filter((x) => x.id !== r.id)]);
    const unsub = supabaseService.rooms.subscribeToWaiting(
      upsert,
      (id) => setRooms((prev) => prev.filter((r) => r.id !== id)),
      (r) => setRooms((prev) => (prev.some((x) => x.id === r.id) ? prev.map((x) => (x.id === r.id ? r : x)) : [r, ...prev])),
    );

    return unsub;
  }, []);

  const filtered = rooms.filter((r) => {
    if (filter === 'blitz' && r.timeControl !== 'blitz') return false;
    if (filter === 'rapid' && r.timeControl !== 'rapid') return false;
    if (filter === 'ranked' && !r.isPublic) return false;
    if (search) {
      return r.hostName.toLowerCase().includes(search.toLowerCase());
    }
    return true;
  });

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
      <div className="row" style={{ marginBottom: 18 }}>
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

      <div className="card" style={{ padding: 14, marginBottom: 12 }}>
        <div className="row wrap" style={{ gap: 10 }}>
          <div className="row" style={{ padding: '6px 10px', background: 'var(--surface-2)', borderRadius: 8, border: '1px solid var(--border)', flex: '1 1 200px', gap: 8 }}>
            <Icon name="search" size={14} style={{ color: 'var(--text-3)' }} />
            <input
              style={{ background: 'transparent', border: 'none', color: 'var(--text)', fontSize: 13, width: '100%' }}
              placeholder={t('join.searchPlaceholder')}
              aria-label={t('join.searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="row wrap" style={{ gap: 4 }}>
            {FILTERS.map(([k, l]) => (
              <button
                key={k}
                onClick={() => setFilter(k)}
                className="btn sm"
                aria-pressed={filter === k}
                style={{
                  background: filter === k ? 'var(--card-hi)' : 'transparent',
                  border: filter === k ? '1px solid var(--border-hi)' : '1px solid transparent',
                  color: filter === k ? 'var(--text)' : 'var(--text-2)',
                }}
              >{l}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        <div className="room-row room-row-head" style={{
          padding: '10px 16px',
          borderBottom: '1px solid var(--border)', background: 'var(--surface-2)',
          fontSize: 11, fontWeight: 600, letterSpacing: '.06em', textTransform: 'uppercase' as const, color: 'var(--text-3)',
        }}>
          <div>{t('join.table.room')}</div><div>{t('join.table.host')}</div><div>{t('join.table.mode')}</div><div>{t('join.table.created')}</div><div>{t('join.table.players')}</div><div></div>
        </div>

        {loading && (
          <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--text-3)', fontSize: 13 }}>
            {t('join.loadingGames')}
          </div>
        )}

        {!loading && filtered.length === 0 && (
          <div style={{ padding: '32px 16px', textAlign: 'center' }}>
            <div style={{ color: 'var(--text-2)', fontSize: 14, fontWeight: 600 }}>{t('join.noPublicGames')}</div>
            <div className="t-cap" style={{ marginTop: 6 }}>{t('join.createOneToStart')}</div>
          </div>
        )}

        {!loading && filtered.map((r) => (
          <div key={r.id} className="room-row" style={{
            padding: '12px 16px', borderBottom: '1px solid var(--border)', fontSize: 13,
          }}>
            <div className="t-mono" style={{ fontWeight: 600 }}>{r.code}</div>
            <div className="row" style={{ gap: 10, minWidth: 0 }}>
              <Avatar name={r.hostName} size={26} status="online" />
              <div style={{ minWidth: 0 }}>
                <div className="ellipsis" style={{ fontWeight: 600 }}>{r.hostName}</div>
                <div className="t-cap t-mono">{r.hostElo > 0 ? `ELO ${r.hostElo}` : '—'}</div>
              </div>
            </div>
            <div className="t-mono" style={{ fontSize: 12 }}>{r.exactTime ?? timeControlLabel(t, r.timeControl)}</div>
            <div className="t-mono" style={{ fontSize: 12, color: 'var(--text-2)' }}>{relativeTime(t, r.createdAt)}</div>
            <div className="t-mono" style={{ fontSize: 12, color: 'var(--text-2)' }}>1/2</div>
            <button className="btn sm primary" aria-label={t('join.joinHost', { name: r.hostName })} disabled={!nameReady} onClick={() => handleJoinRoom(r.code)}>{t('join.join')}</button>
          </div>
        ))}
      </div>
    </div>
  );
}
