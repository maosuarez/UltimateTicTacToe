import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { GameState, Player, TerminationReason, TimeControl } from '@ultimate-tricki/types';
import type { AgentFailure, MakeMoveResult } from '@/types/agent.types';
import { initGame, reconcileClock, applyIncrement, startSeconds, TIME_PRESETS, drawSide, otherSide } from '@ultimate-tricki/game-core';
import { gameEngineService } from '@/services/game-engine.service';
import { agentNameFromId } from '@/config/aiAgents';
import { useNetworkStore } from '@/stores/network.store';
import { useOpeningStore } from '@/stores/opening.store';

/** Draws the person's side for a game against a bot, and counts it for the next draw. */
function drawMySide(): Player {
  const { ai, count } = useOpeningStore.getState();
  const side = drawSide(ai);
  count('ai', side);
  return side;
}

/** Who sits on each side of a game against a bot. */
function seats(myName: string, botName: string, mySide: Player): Pick<GameStore, 'playerX' | 'playerO' | 'botSide'> {
  return { playerX: mySide === 'X' ? myName : botName, playerO: mySide === 'X' ? botName : myName, botSide: otherSide(mySide) };
}

interface ChatMessage {
  who: string;
  text: string;
  timestamp: string;
}

interface GameStore {
  game: GameState;
  playerX: string;
  playerO: string;
  chatMessages: ChatMessage[];
  gameWinner: Player | 'draw' | null;
  terminationReason: TerminationReason | null;
  /** Details behind `terminationReason: 'agent_failure'`; null in every other case. */
  agentFailure: AgentFailure | null;
  isActive: boolean;
  /** When the game really began (the server's time for a resumed online match); null before any game. */
  startedAtMs: number | null;
  /** When the game ended; stays null while it is in progress. */
  endedAtMs: number | null;
  timeX: number;
  timeO: number;
  timeControl: TimeControl;
  aiAgentId: string | null;
  /** Serialized IR of the builder model being test-played (mode 'ai'); null in every other game. */
  customModelIr: string | null;
  botSide: 'X' | 'O' | null;
  mode: 'local' | 'ai' | 'online' | 'custom_agent';
  setGame: (game: GameState) => void;
  resetGame: () => void;
  makeMove: (sb: number, cell: number) => MakeMoveResult;
  /** Ends the game as a loss of the agent side because it could not move. */
  forfeitByAgent: (failure: AgentFailure) => void;
  addChatMessage: (msg: ChatMessage) => void;
  startLocalGame: (nameX: string, nameO: string, timeControl: TimeControl) => void;
  /** Against a bot the person's side is drawn, unless `mySide` says it. */
  startAiGame: (myName: string, agentId: string, timeControl: TimeControl, mySide?: Player) => void;
  /** Test-play against a model from the AI Builder. The session is opened by useAIAgent from `irJson`. */
  startCustomModelGame: (myName: string, modelName: string, irJson: string, timeControl: TimeControl, mySide?: Player) => void;
  /** `startedAtMs` is the original start of a match that is resumed; now when left out. */
  startOnlineGame: (nameX: string, nameO: string, timeControl: TimeControl, startedAtMs?: number) => void;
  startAgentGame: (myName: string, agentName: string, timeControl: TimeControl, mySide?: Player) => void;
  tickTimer: () => void;
  /** Applies a server-confirmed resignation, timeout or abandonment — never a locally-guessed outcome. */
  applyServerTermination: (winner: Player, reason: Extract<TerminationReason, 'resignation' | 'timeout' | 'abandonment'>) => void;
}

export const useGameStore = create<GameStore>()(
  devtools(
    (set, get) => ({
      game: initGame(),
      playerX: 'Player X',
      playerO: 'Player O',
      chatMessages: [],
      gameWinner: null,
      terminationReason: null,
      agentFailure: null,
      isActive: false,
      startedAtMs: null,
      endedAtMs: null,
      timeX: 300,
      timeO: 300,
      timeControl: TIME_PRESETS.blitz,
      aiAgentId: null,
      customModelIr: null,
      botSide: null,
      mode: 'local' as 'local' | 'ai' | 'online' | 'custom_agent',

      setGame: (game) => set({ game }),

      resetGame: () => set({ game: initGame(), gameWinner: null, terminationReason: null, agentFailure: null, chatMessages: [], isActive: false, startedAtMs: null, endedAtMs: null, timeX: 300, timeO: 300, timeControl: TIME_PRESETS.blitz, aiAgentId: null, customModelIr: null, botSide: null, mode: 'local' as 'local' | 'ai' | 'online' | 'custom_agent' }),

      makeMove: (sb, cell) => {
        const { game, gameWinner, mode, timeX, timeO, timeControl } = get();
        if (gameWinner !== null) return { ok: false, reason: 'game_over' };

        const result = gameEngineService.applyMove(game, sb, cell);
        if (!result.isValid) return { ok: false, reason: 'invalid_move' };
        // With a server clock the increment arrives in the next sync, which the
        // deciding move doesn't wait for.
        const serverClock = mode === 'online' && useNetworkStore.getState().clockSync !== null;
        set({
          ...(serverClock && result.gameWinner === null ? {} : applyIncrement({ timeX, timeO }, game.turn, timeControl)),
          game: result.nextState,
          gameWinner: result.gameWinner,
          terminationReason: result.gameWinner !== null ? 'grid_victory' : null,
        });
        return { ok: true };
      },

      forfeitByAgent: (failure) => {
        const { gameWinner, botSide } = get();
        if (gameWinner !== null || botSide === null) return;
        set({
          gameWinner: botSide === 'X' ? 'O' : 'X',
          terminationReason: 'agent_failure',
          agentFailure: failure,
        });
      },

      addChatMessage: (msg) =>
        set((state) => ({ chatMessages: [...state.chatMessages, msg] })),

      startLocalGame: (nameX, nameO, timeControl) =>
        set({
          game: initGame(),
          playerX: nameX,
          playerO: nameO,
          chatMessages: [],
          gameWinner: null,
          terminationReason: null,
          agentFailure: null,
          isActive: true,
          startedAtMs: Date.now(),
          endedAtMs: null,
          timeX: startSeconds(timeControl),
          timeO: startSeconds(timeControl),
          timeControl,
          aiAgentId: null,
          customModelIr: null,
          botSide: null,
          mode: 'local',
        }),

      startAiGame: (myName, agentId, timeControl, mySide = drawMySide()) =>
        set({
          game: initGame(),
          ...seats(myName, agentNameFromId(agentId), mySide),
          chatMessages: [],
          gameWinner: null,
          terminationReason: null,
          agentFailure: null,
          isActive: true,
          startedAtMs: Date.now(),
          endedAtMs: null,
          timeX: startSeconds(timeControl),
          timeO: startSeconds(timeControl),
          timeControl,
          aiAgentId: agentId,
          customModelIr: null,
          mode: 'ai',
        }),

      startCustomModelGame: (myName, modelName, irJson, timeControl, mySide = drawMySide()) =>
        set({
          game: initGame(),
          ...seats(myName, modelName, mySide),
          chatMessages: [],
          gameWinner: null,
          terminationReason: null,
          agentFailure: null,
          isActive: true,
          startedAtMs: Date.now(),
          endedAtMs: null,
          timeX: startSeconds(timeControl),
          timeO: startSeconds(timeControl),
          timeControl,
          aiAgentId: null,
          customModelIr: irJson,
          mode: 'ai',
        }),

      startOnlineGame: (nameX, nameO, timeControl, startedAtMs = Date.now()) =>
        set({
          game: initGame(),
          playerX: nameX,
          playerO: nameO,
          chatMessages: [],
          gameWinner: null,
          terminationReason: null,
          agentFailure: null,
          isActive: true,
          startedAtMs,
          endedAtMs: null,
          timeX: startSeconds(timeControl),
          timeO: startSeconds(timeControl),
          timeControl,
          aiAgentId: null,
          customModelIr: null,
          botSide: null,
          mode: 'online',
        }),

      startAgentGame: (myName, agentName, timeControl, mySide = drawMySide()) =>
        set({
          game: initGame(),
          ...seats(myName, agentName, mySide),
          chatMessages: [],
          gameWinner: null,
          terminationReason: null,
          agentFailure: null,
          isActive: true,
          startedAtMs: Date.now(),
          endedAtMs: null,
          timeX: startSeconds(timeControl),
          timeO: startSeconds(timeControl),
          timeControl,
          aiAgentId: null,
          customModelIr: null,
          mode: 'custom_agent',
        }),

      tickTimer: () => {
        const { game, timeControl, gameWinner, mode } = get();
        if (gameWinner !== null) return;
        if (timeControl.unlimited) return;

        // Online matches anchor the displayed countdown to the last
        // server-authoritative clock sync instead of decrementing blindly —
        // see design.md's client clock reconciliation model ($\Delta t$ from
        // the moment of packet arrival, not wall-clock comparison). Reaching
        // 0 here only clamps the display: the match doesn't end until
        // claim_online_timeout confirms it server-side (see useOnlineGame).
        if (mode === 'online') {
          const sync = useNetworkStore.getState().clockSync;
          if (sync) {
            set(reconcileClock(sync, Date.now()));
            return;
          }
          // No sync yet (guest opponent — non-authoritative match): fall
          // through to the legacy local countdown below.
        }

        if (game.turn === 'X') {
          const newTime = Math.max(0, get().timeX - 1);
          set({ timeX: newTime });
          if (newTime === 0) set({ gameWinner: 'O', terminationReason: 'timeout' });
        } else {
          const newTime = Math.max(0, get().timeO - 1);
          set({ timeO: newTime });
          if (newTime === 0) set({ gameWinner: 'X', terminationReason: 'timeout' });
        }
      },

      applyServerTermination: (winner, reason) =>
        set({ gameWinner: winner, terminationReason: reason }),
    }),
    { name: 'GameStore' }
  )
);

// Stamps the end of the game wherever it was decided (grid, clock, resignation,
// agent failure), so the duration stops there and not when the result is read.
useGameStore.subscribe((state) => {
  if (state.gameWinner !== null && state.endedAtMs === null && state.startedAtMs !== null) {
    useGameStore.setState({ endedAtMs: Date.now() });
  }
});
