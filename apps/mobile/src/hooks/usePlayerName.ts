import { useMyUsername } from './useMyUsername';
import { useUserStore } from '../stores/userStore';
import { DEFAULT_NAME_X } from '../utils/playerName';

/** The name the player has in a game against a bot. */
export function usePlayerName(): string {
  const guestName = useUserStore((u) => u.guestName);
  const me = useMyUsername();
  return guestName || (me.status === 'ready' && me.username) || DEFAULT_NAME_X;
}
