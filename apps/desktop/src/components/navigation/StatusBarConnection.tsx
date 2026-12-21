import React from 'react';
import { useTranslation } from 'react-i18next';
import { useNetworkStore } from '@/stores/network.store';
import { linkState, type LinkState } from '@/utils/matchStatus';

interface StatusBarConnectionProps {
  signedIn: boolean;
  guest: boolean;
}

interface Pill {
  dot: 'g' | 'a' | 'r' | null;
  labelKey: string;
}

const LINK_PILL: Record<LinkState, Pill> = {
  connected: { dot: 'g', labelKey: 'connection.online' },
  opponent_away: { dot: 'g', labelKey: 'connection.online' },
  connecting: { dot: 'a', labelKey: 'connection.connecting' },
  reconnecting: { dot: 'a', labelKey: 'connection.reconnecting' },
  lost: { dot: 'r', labelKey: 'connection.offline' },
};

/** Who is signed in; while a room or online match is open, the state of its connection instead. */
export function statusBarPill(signedIn: boolean, guest: boolean, link: LinkState | null): Pill {
  if (link !== null) return LINK_PILL[link];
  if (signedIn) return { dot: 'g', labelKey: 'connection.signedIn' };
  return { dot: null, labelKey: guest ? 'connection.guest' : 'connection.signedOut' };
}

export function StatusBarConnection({ signedIn, guest }: StatusBarConnectionProps): React.ReactElement {
  const { t } = useTranslation();
  const inRoom = useNetworkStore((s) => s.roomCode !== null || s.activeMatchId !== null);
  const status = useNetworkStore((s) => s.status);
  const failure = useNetworkStore((s) => s.failure);
  const { dot, labelKey } = statusBarPill(signedIn, guest, inRoom ? linkState({ status, failure, opponentAway: false }) : null);
  return (
    <div className="pill" data-testid="statusbar-connection">
      <div className={`dot ${dot ?? ''}`} style={dot === null ? { background: 'var(--text-3)' } : undefined} />
      <span>{t(labelKey)}</span>
    </div>
  );
}
