import React from 'react';
import { useNetworkStore } from '@/stores/network.store';
import { linkState, type LinkState } from '@/utils/matchStatus';

interface StatusBarConnectionProps {
  signedIn: boolean;
  guest: boolean;
}

interface Pill {
  dot: 'g' | 'a' | 'r' | null;
  label: string;
}

const LINK_PILL: Record<LinkState, Pill> = {
  connected: { dot: 'g', label: 'Online' },
  opponent_away: { dot: 'g', label: 'Online' },
  connecting: { dot: 'a', label: 'Connecting…' },
  reconnecting: { dot: 'a', label: 'Reconnecting…' },
  lost: { dot: 'r', label: 'Offline' },
};

/** Who is signed in; while a room or online match is open, the state of its connection instead. */
export function statusBarPill(signedIn: boolean, guest: boolean, link: LinkState | null): Pill {
  if (link !== null) return LINK_PILL[link];
  if (signedIn) return { dot: 'g', label: 'Signed in' };
  return { dot: null, label: guest ? 'Guest' : 'Signed Out' };
}

export function StatusBarConnection({ signedIn, guest }: StatusBarConnectionProps): React.ReactElement {
  const inRoom = useNetworkStore((s) => s.roomCode !== null || s.activeMatchId !== null);
  const status = useNetworkStore((s) => s.status);
  const failure = useNetworkStore((s) => s.failure);
  const { dot, label } = statusBarPill(signedIn, guest, inRoom ? linkState({ status, failure, opponentAway: false }) : null);
  return (
    <div className="pill" data-testid="statusbar-connection">
      <div className={`dot ${dot ?? ''}`} style={dot === null ? { background: 'var(--text-3)' } : undefined} />
      <span>{label}</span>
    </div>
  );
}
