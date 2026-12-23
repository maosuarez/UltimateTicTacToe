import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NO_CHALLENGES, challengeActions, challengeSpeed, headToHead, type ChallengeChange, type ChallengeState, type IncomingChallenge } from '../challenge';

const nova = { id: 'nova', name: 'Nova', avatarUrl: null };
const incoming = (id: string, secondsLeft = 60): IncomingChallenge => ({ id, from: nova, rating: 1200, baseSeconds: 300, secondsLeft });

let state: ChallengeState;
let change: (c: ChallengeChange) => void;
let ready: () => void;
const stop = vi.fn();
const api = {
  send: vi.fn(async () => 'c1'),
  pending: vi.fn(async (): Promise<IncomingChallenge | null> => null),
  answer: vi.fn(async (_id: string, accept: boolean) => (accept ? 'ABC-234' : null)),
  cancel: vi.fn(async () => {}),
  follow: vi.fn((_user: string, onChange: typeof change, onReady: typeof ready) => { change = onChange; ready = onReady; return stop; }),
};
const make = () => challengeActions(api, () => state, (part) => { state = { ...state, ...part }; });
const settle = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => { vi.useFakeTimers(); vi.clearAllMocks(); vi.spyOn(console, 'warn').mockImplementation(() => {}); state = NO_CHALLENGES; });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe('my challenge', () => {
  it('is sent once, when the room is ready, and follows the answer', async () => {
    const a = make();
    a.listen('me');
    a.challenge(nova, 300);
    expect(state.outgoing?.phase).toBe('opening');
    await Promise.all([a.deliver('ABC-234'), a.deliver('ABC-234')]);
    expect(api.send.mock.calls).toEqual([['nova', 'ABC-234', 300]]);
    expect(state.outgoing).toMatchObject({ phase: 'waiting', id: 'c1' });
    change({ id: 'c1', status: 'declined' });
    expect(state.outgoing?.phase).toBe('declined');
    await vi.advanceTimersByTimeAsync(70_000);
    expect(state.outgoing?.phase).toBe('declined');
  });

  it('expires without an answer, but a yes in the last moment counts', async () => {
    const a = make();
    a.listen('me');
    a.challenge(nova, 300);
    await a.deliver('R');
    await vi.advanceTimersByTimeAsync(61_000);
    expect(state.outgoing?.phase).toBe('waiting');
    await vi.advanceTimersByTimeAsync(3_000);
    expect(state.outgoing?.phase).toBe('expired');
    change({ id: 'c1', status: 'accepted' });
    expect(state.outgoing?.phase).toBe('accepted');
  });

  it('is cancelled when taken back, even while it was being sent', async () => {
    const a = make();
    a.challenge(nova, 300);
    await a.deliver('R');
    a.withdraw();
    expect(api.cancel).toHaveBeenCalledWith('c1');
    api.cancel.mockClear();
    a.challenge(nova, 300);
    const sent = a.deliver('R');
    a.withdraw();
    await sent;
    expect(state.outgoing).toBeNull();
    expect(api.cancel).toHaveBeenCalledWith('c1');
  });

  it.each([['CHALLENGE_TOO_SOON', 'tooSoon'], ['boom', 'failed']])('says why it was not sent: %s', async (message, phase) => {
    api.send.mockRejectedValueOnce(new Error(message));
    const a = make();
    a.challenge(nova, 300);
    await a.deliver('R');
    expect(state.outgoing?.phase).toBe(phase);
  });
});

describe('a challenge for me', () => {
  it('shows until its time is over, and also after a reconnection', async () => {
    const a = make();
    a.listen('me');
    api.pending.mockResolvedValueOnce(incoming('x', 20));
    ready();
    await settle();
    expect(state.incoming?.id).toBe('x');
    await vi.advanceTimersByTimeAsync(20_000);
    expect(state.incoming).toBeNull();
  });

  it('disappears when it is taken back or answered in another device', async () => {
    const a = make();
    a.listen('me');
    api.pending.mockResolvedValueOnce(incoming('x'));
    change({ id: 'x', status: 'pending' });
    await settle();
    expect(state.incoming).not.toBeNull();
    change({ id: 'x', status: 'cancelled' });
    await settle();
    expect(state.incoming).toBeNull();
  });

  it('accepting gives the room and takes back mine', async () => {
    const a = make();
    a.challenge({ ...nova, id: 'bea' }, 180);
    await a.deliver('R');
    state = { ...state, incoming: incoming('x') };
    await expect(a.accept()).resolves.toBe(true);
    expect(state).toMatchObject({ joining: 'ABC-234', incoming: null, outgoing: null, accepting: false });
    expect(api.cancel).toHaveBeenCalledWith('c1');
    a.joined();
    expect(state.joining).toBeNull();
  });

  it.each([['CHALLENGE_GONE', 'gone', 0], ['boom', 'failed', 1]])('stays with the reason when accepting fails: %s', async (message, reason, answers) => {
    api.answer.mockRejectedValueOnce(new Error(message));
    const a = make();
    state = { ...state, incoming: incoming('x') };
    await expect(a.accept()).resolves.toBe(false);
    expect(state).toMatchObject({ acceptError: reason, joining: null });
    api.answer.mockClear();
    a.decline();
    expect(state.incoming).toBeNull();
    expect(api.answer).toHaveBeenCalledTimes(answers);
  });

  it('a declined one does not come back with a late reading', async () => {
    const a = make();
    a.listen('me');
    state = { ...state, incoming: incoming('x') };
    a.decline();
    expect(api.answer).toHaveBeenCalledWith('x', false);
    api.pending.mockResolvedValueOnce(incoming('x'));
    ready();
    await settle();
    expect(state.incoming).toBeNull();
  });
});

it('forgets everything when it stops listening', async () => {
  const a = make();
  const end = a.listen('me');
  a.challenge(nova, 300);
  await a.deliver('R');
  end();
  expect(stop).toHaveBeenCalled();
  expect(api.cancel).toHaveBeenCalledWith('c1');
  expect(state).toEqual(NO_CHALLENGES);
});

it('names the times on offer and counts matches from one side', () => {
  expect([180, 300, 600, 420].map(challengeSpeed)).toEqual(['bullet', 'blitz', 'long', null]);
  expect(headToHead([
    { playerXId: 'me', result: 'x_wins' }, { playerXId: 'nova', result: 'x_wins' }, { playerXId: 'nova', result: 'o_wins' },
    { playerXId: 'me', result: 'draw' }, { playerXId: 'me', result: 'abandoned' },
  ], 'me')).toEqual({ won: 2, drawn: 1, lost: 1 });
});
