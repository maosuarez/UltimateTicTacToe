import type { Player } from '@ultimate-tricki/types';

/** Colors each mark can take: the same ones as on the web. The two lists share none, so sides never look alike. */
export const MARK_COLORS = {
  X: { blue: '#3B82F6', cyan: '#06B6D4', violet: '#8B5CF6', green: '#22C55E' },
  O: { red: '#EF4444', amber: '#F59E0B', pink: '#EC4899', gray: '#71717A' },
} as const satisfies Record<Player, Record<string, string>>;
