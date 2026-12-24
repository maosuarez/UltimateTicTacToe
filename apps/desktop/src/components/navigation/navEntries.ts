import type { ScreenName } from '@ultimate-tricki/types';

interface NavEntry {
  k: string;
  icon: string;
  labelKey: string;
  screen: ScreenName;
}

export const GAME_ITEMS: NavEntry[] = [
  { k: 'home', icon: 'home', labelKey: 'nav.home', screen: 'home' },
  { k: 'play', icon: 'play', labelKey: 'nav.play', screen: 'game' },
  { k: 'create', icon: 'plus', labelKey: 'nav.createGame', screen: 'create' },
  { k: 'join', icon: 'users', labelKey: 'nav.joinGame', screen: 'join' },
  { k: 'lobby', icon: 'chat', labelKey: 'nav.lobby', screen: 'lobby' },
];

export const ACCOUNT_ITEMS: NavEntry[] = [
  { k: 'profile', icon: 'user', labelKey: 'nav.profile', screen: 'profile' },
  { k: 'history', icon: 'history', labelKey: 'nav.history', screen: 'history' },
  { k: 'achievements', icon: 'trophy', labelKey: 'nav.achievements', screen: 'achievements' },
  { k: 'ranking', icon: 'medal', labelKey: 'nav.ranking', screen: 'ranking' },
  { k: 'friends', icon: 'users', labelKey: 'nav.friends', screen: 'friends' },
  { k: 'ai-builder', icon: 'cpu', labelKey: 'nav.aiBuilder', screen: 'ai-builder' },
  { k: 'tournament', icon: 'trophy', labelKey: 'nav.tournament', screen: 'tournament' },
];
export const DEVELOPER_ITEM: NavEntry = { k: 'developer-agents', icon: 'cpu', labelKey: 'nav.developerAgents', screen: 'developer-agents' };
