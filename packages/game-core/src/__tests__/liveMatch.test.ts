import { describe, expect, it } from 'vitest';
import { answerSession, isAlreadyPlaying, isSameAccount, joinableRooms } from '../liveMatch';

describe('answerSession', () => {
  const mine = { userId: 'me', since: 100 };
  it('ignores the rival', () => expect(answerSession({ type: 'session', userId: 'rival', since: 200, takeover: true }, mine)).toBe('ignore'));
  it('leaves the match to the device that took it, whatever its clock says', () => {
    expect(answerSession({ type: 'session', userId: 'me', since: 1, takeover: true }, mine)).toBe('yield');
    expect(answerSession({ type: 'session', userId: 'me', since: 101 }, mine)).toBe('yield');
  });
  it('answers a device that was asleep when the match moved', () => {
    expect(answerSession({ type: 'session', userId: 'me', since: 99 }, mine)).toBe('claim');
  });
  it('never answers a tie, so two devices cannot argue for ever', () => {
    expect(answerSession({ type: 'session', userId: 'me', since: 100 }, mine)).toBe('ignore');
  });
});

describe('accounts and rooms', () => {
  it('compares accounts, and no account is nobody', () => {
    expect(isSameAccount('a', 'a')).toBe(true);
    expect(isSameAccount(null, null)).toBe(false);
    expect(isSameAccount('', '')).toBe(false);
  });
  it('hides my own rooms only', () => {
    const rooms = [{ hostId: 'me' }, { hostId: 'other' }, { hostId: null }];
    expect(joinableRooms(rooms, 'me')).toEqual([{ hostId: 'other' }, { hostId: null }]);
    expect(joinableRooms(rooms, null)).toEqual(rooms);
  });
  it('recognises the answer of the server', () => {
    expect(isAlreadyPlaying({ message: 'ALREADY_ACTIVE' })).toBe(true);
    expect(isAlreadyPlaying(new Error('network'))).toBe(false);
    expect(isAlreadyPlaying(null)).toBe(false);
  });
});
