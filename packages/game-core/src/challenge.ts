// Challenges between friends: the times on offer, the shared state and the steps
// it goes through. Each app gives its own way to reach the server and wraps the
// state in its own store, so the three follow the same rules.

/** Minutes per side a friend can be challenged to. */
export const CHALLENGE_MINUTES = { bullet: 3, blitz: 5, long: 10 } as const;
export type ChallengeSpeed = keyof typeof CHALLENGE_MINUTES;
export const CHALLENGE_SPEEDS = Object.keys(CHALLENGE_MINUTES) as ChallengeSpeed[];

/** How long a challenge waits; the server uses the same time. */
export const CHALLENGE_SECONDS = 60;
/** An answer given in the last moment may still be on its way. */
const ANSWER_GRACE_MS = 3_000;

export function challengeSpeed(baseSeconds: number): ChallengeSpeed | null {
  return CHALLENGE_SPEEDS.find((s) => CHALLENGE_MINUTES[s] * 60 === baseSeconds) ?? null;
}

export interface ChallengeFriend {
  id: string;
  name: string;
  avatarUrl: string | null;
}

export interface IncomingChallenge {
  id: string;
  from: ChallengeFriend;
  rating: number;
  baseSeconds: number;
  secondsLeft: number;
}

/** `opening`: the room is not ready yet; `sending`: on its way to the server. */
export type OutgoingPhase = 'opening' | 'sending' | 'waiting' | 'accepted' | 'declined' | 'expired' | 'tooSoon' | 'failed';

export interface OutgoingChallenge {
  friend: ChallengeFriend;
  baseSeconds: number;
  phase: OutgoingPhase;
  id: string | null;
  /** Epoch milliseconds; set while waiting. */
  expiresAt: number | null;
}

export interface ChallengeState {
  outgoing: OutgoingChallenge | null;
  incoming: IncomingChallenge | null;
  /** My yes is on its way. */
  accepting: boolean;
  /** Why my yes did not work. */
  acceptError: 'gone' | 'failed' | null;
  /** Room of the challenge I accepted, until the app joins it. */
  joining: string | null;
}

export const NO_CHALLENGES: ChallengeState = { outgoing: null, incoming: null, accepting: false, acceptError: null, joining: null };

export interface ChallengeChange {
  id: string;
  status: string;
}

export interface ChallengeApi {
  /** Rejects with a message holding CHALLENGE_TOO_SOON when the friend was just asked. */
  send: (friendId: string, roomCode: string, baseSeconds: number) => Promise<string>;
  /** The newest one waiting for my answer. */
  pending: () => Promise<IncomingChallenge | null>;
  /** Gives the room code when accepted. Rejects with CHALLENGE_GONE when it is over. */
  answer: (id: string, accept: boolean) => Promise<string | null>;
  cancel: (id: string) => Promise<void>;
  /** `onReady` runs on every (re)connection, after which something may have been missed. */
  follow: (userId: string, onChange: (change: ChallengeChange) => void, onReady: () => void) => () => void;
}

export interface ChallengeActions {
  /** Starts a challenge; the app then opens a room and calls `deliver`. */
  challenge: (friend: ChallengeFriend, baseSeconds: number) => void;
  /** The room is ready: sends its code. Does nothing if it was already sent. */
  deliver: (roomCode: string) => Promise<void>;
  /** Takes my challenge back, or clears the one that ended. */
  withdraw: () => void;
  accept: () => Promise<boolean>;
  decline: () => void;
  /** The app joined the room it accepted. */
  joined: () => void;
  /** Follows my challenges while the app is open; returns a function that stops it. */
  listen: (userId: string) => () => void;
}

const says = (err: unknown, code: string): boolean =>
  err !== null && typeof err === 'object' && String((err as { message?: unknown }).message).includes(code);

export function challengeActions(api: ChallengeApi, get: () => ChallengeState, set: (part: Partial<ChallengeState>) => void): ChallengeActions {
  let outgoingTimer: ReturnType<typeof setTimeout> | undefined;
  let incomingTimer: ReturnType<typeof setTimeout> | undefined;
  /** Counts my challenges, so a late answer about an old one is told apart. */
  let turn = 0;
  let answeredId: string | null = null;

  const update = (part: Partial<OutgoingChallenge>): void => {
    const { outgoing } = get();
    if (outgoing !== null) set({ outgoing: { ...outgoing, ...part } });
  };
  const forget = (id: string): void => { void api.cancel(id).catch((err: unknown) => console.warn('[challenge] not cancelled:', err)); };

  const showIncoming = (incoming: IncomingChallenge | null): void => {
    clearTimeout(incomingTimer);
    const next = incoming !== null && incoming.id !== answeredId ? incoming : null;
    set({ incoming: next, acceptError: null });
    if (next !== null) incomingTimer = setTimeout(() => set({ incoming: null, acceptError: null }), next.secondsLeft * 1000);
  };
  let reading = 0;
  const refresh = async (): Promise<void> => {
    const mine = ++reading;
    try {
      const pending = await api.pending();
      if (mine === reading && !get().accepting) showIncoming(pending);
    } catch (err) {
      console.warn('[challenge] could not be read:', err);
    }
  };

  const withdraw = (): void => {
    const { outgoing } = get();
    turn += 1;
    clearTimeout(outgoingTimer);
    if (outgoing?.phase === 'waiting' && outgoing.id !== null) forget(outgoing.id);
    if (outgoing !== null) set({ outgoing: null });
  };

  return {
    withdraw,

    challenge: (friend, baseSeconds) => {
      withdraw();
      set({ outgoing: { friend, baseSeconds, phase: 'opening', id: null, expiresAt: null } });
    },

    deliver: async (roomCode) => {
      const { outgoing } = get();
      if (outgoing?.phase !== 'opening') return;
      const mine = turn;
      update({ phase: 'sending' });
      try {
        const id = await api.send(outgoing.friend.id, roomCode, outgoing.baseSeconds);
        if (mine !== turn) { forget(id); return; }
        update({ phase: 'waiting', id, expiresAt: Date.now() + CHALLENGE_SECONDS * 1000 });
        outgoingTimer = setTimeout(() => update({ phase: 'expired' }), CHALLENGE_SECONDS * 1000 + ANSWER_GRACE_MS);
      } catch (err) {
        console.warn('[challenge] not sent:', err);
        if (mine === turn) update({ phase: says(err, 'CHALLENGE_TOO_SOON') ? 'tooSoon' : 'failed' });
      }
    },

    accept: async () => {
      const { incoming, accepting } = get();
      if (incoming === null || accepting) return false;
      set({ accepting: true, acceptError: null });
      try {
        const code = await api.answer(incoming.id, true);
        answeredId = incoming.id;
        clearTimeout(incomingTimer);
        withdraw(); // I may have been waiting for somebody too.
        set({ accepting: false, incoming: null, joining: code });
        return code !== null;
      } catch (err) {
        console.warn('[challenge] not accepted:', err);
        set({ accepting: false, acceptError: says(err, 'CHALLENGE_GONE') ? 'gone' : 'failed' });
        return false;
      }
    },

    decline: () => {
      const { incoming, acceptError } = get();
      if (incoming === null) return;
      answeredId = incoming.id;
      showIncoming(null);
      if (acceptError !== 'gone') void api.answer(incoming.id, false).catch((err: unknown) => console.warn('[challenge] not declined:', err));
    },

    joined: () => set({ joining: null }),

    listen: (userId) => {
      const stop = api.follow(userId, ({ id, status }) => {
        const { outgoing } = get();
        if (outgoing === null || outgoing.id !== id) { void refresh(); return; }
        if (status !== 'accepted' && status !== 'declined') return;
        clearTimeout(outgoingTimer);
        update({ phase: status });
      }, () => void refresh());
      return () => {
        stop();
        reading += 1;
        withdraw();
        clearTimeout(incomingTimer);
        set(NO_CHALLENGES);
      };
    },
  };
}

/** Matches between two players, as one of them sees them. */
export interface HeadToHead {
  won: number;
  drawn: number;
  lost: number;
}

export function headToHead(matches: ReadonlyArray<{ playerXId: string | null; result: string }>, me: string): HeadToHead {
  const tally: HeadToHead = { won: 0, drawn: 0, lost: 0 };
  for (const { playerXId, result } of matches) {
    if (result === 'draw') tally.drawn += 1;
    else if (result === 'x_wins' || result === 'o_wins') tally[(result === 'x_wins') === (playerXId === me) ? 'won' : 'lost'] += 1;
  }
  return tally;
}
