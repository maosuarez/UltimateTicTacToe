import type { ConnectionFailure, ConnectionStatus } from '@/types/network.types';

export type GameMode = 'local' | 'online';

/** The link to the opponent in an online match; null for games played on this device. */
export type LinkState = 'connected' | 'connecting' | 'reconnecting' | 'lost' | 'opponent_away';

const LINK_KEY: Record<LinkState, string> = {
  connected: 'matchStatus.link.connected',
  connecting: 'matchStatus.link.connecting',
  reconnecting: 'matchStatus.link.reconnecting',
  lost: 'matchStatus.link.lost',
  opponent_away: 'matchStatus.link.opponent_away',
};

export interface MatchStatus {
  /** i18n key of the match kind. */
  titleKey: string;
  detailKey: string;
  link: LinkState | null;
}

export interface MatchStatusInput {
  mode: GameMode;
  status: ConnectionStatus;
  failure: ConnectionFailure | null;
  opponentAway: boolean;
}

export function linkState({ status, failure, opponentAway }: Pick<MatchStatusInput, 'status' | 'failure' | 'opponentAway'>): LinkState {
  if (failure !== null || status === 'error') return 'lost';
  if (status === 'disconnected') return 'reconnecting';
  if (status === 'connected') return opponentAway ? 'opponent_away' : 'connected';
  return 'connecting';
}

/** What the match panel says: the real mode and, online, the real state of the connection. No latency is measured. */
export function matchStatus(input: MatchStatusInput): MatchStatus {
  if (input.mode === 'local') return { titleKey: 'matchStatus.local', detailKey: 'matchStatus.twoHere', link: null };
  const link = linkState(input);
  return { titleKey: 'matchStatus.online', detailKey: LINK_KEY[link], link };
}

/** Presence of the opponent's avatar dot: only what the connection really tells. */
export function opponentPresence(link: LinkState | null): 'online' | 'offline' | undefined {
  if (link === 'connected') return 'online';
  if (link === 'opponent_away') return 'offline';
  return undefined;
}
