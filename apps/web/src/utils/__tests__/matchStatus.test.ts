import { describe, expect, it } from 'vitest';
import { opponentPresence } from '../matchStatus';

describe('opponentPresence', () => {
  it('claims a state only when the connection really tells it', () => {
    expect(opponentPresence('connected')).toBe('online');
    expect(opponentPresence('opponent_away')).toBe('offline');
  });

  it.each(['connecting', 'reconnecting', 'lost', null] as const)('says nothing while the link is %s', (link) => {
    expect(opponentPresence(link)).toBeUndefined();
  });
});

