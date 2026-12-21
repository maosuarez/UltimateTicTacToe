import type { ConnectionFailure, ConnectionStatus } from '@/types/network.types';

export type GameMode = 'local' | 'ai' | 'online' | 'custom_agent';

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
  /** Values for the detail text, when it has any. */
  detailValues?: { opponent: string };
  link: LinkState | null;
}

export interface MatchStatusInput {
  mode: GameMode;
  opponent: string;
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
  switch (input.mode) {
    case 'online': {
      const link = linkState(input);
      return { titleKey: 'matchStatus.online', detailKey: LINK_KEY[link], link };
    }
    case 'ai':
      return { titleKey: 'matchStatus.ai', detailKey: 'matchStatus.opponentHere', detailValues: { opponent: input.opponent }, link: null };
    case 'custom_agent':
      return { titleKey: 'matchStatus.customAgent', detailKey: 'matchStatus.opponentHere', detailValues: { opponent: input.opponent }, link: null };
    default:
      return { titleKey: 'matchStatus.local', detailKey: 'matchStatus.twoHere', link: null };
  }
}

/** Presence of the opponent's avatar dot: only what the connection really tells. */
export function opponentPresence(link: LinkState | null): 'online' | 'offline' | undefined {
  if (link === 'connected') return 'online';
  if (link === 'opponent_away') return 'offline';
  return undefined;
}

/** The side this device's player has. Online it is the assigned side; against a bot, the one the bot does not play; on a shared device it is X. */
export function localPlayerSide(mode: GameMode, mySide: 'X' | 'O' | null, botSide: 'X' | 'O' | null): 'X' | 'O' {
  if (mode === 'online') return mySide ?? 'X';
  if (mode === 'ai' || mode === 'custom_agent') return (botSide ?? 'O') === 'X' ? 'O' : 'X';
  return 'X';
}
