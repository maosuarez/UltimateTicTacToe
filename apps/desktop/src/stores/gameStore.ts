import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { GameState, Player, TerminationReason } from '@ultimate-tricki/types';
import type { AgentFailure, MakeMoveResult } from '@/types/agent.types';
import { initGame, reconcileClock } from '@ultimate-tricki/game-core';
import { gameEngineService } from '@/services/game-engine.service';
import { agentNameFromId } from '@/config/aiAgents';
import { useNetworkStore } from '@/stores/network.store';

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
  timeX: number;
  timeO: number;
  initialTime: number;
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
  startLocalGame: (nameX: string, nameO: string, timeSecs?: number) => void;
  startAiGame: (nameX: string, agentId: string, timeSecs: number) => void;
  /** Test-play against a model from the AI Builder. The session is opened by useAIAgent from `irJson`. */
  startCustomModelGame: (nameX: string, modelName: string, irJson: string, timeSecs: number) => void;
  startOnlineGame: (nameX: string, nameO: string, timeSecs?: number) => void;
  startAgentGame: (nameX: string, agentName: string, timeSecs?: number) => void;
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
      timeX: 300,
      timeO: 300,
      initialTime: 300,
      aiAgentId: null,
      customModelIr: null,
      botSide: null,
      mode: 'local' as 'local' | 'ai' | 'online' | 'custom_agent',

      setGame: (game) => set({ game }),

      resetGame: () => set({ game: initGame(), gameWinner: null, terminationReason: null, agentFailure: null, chatMessages: [], isActive: false, timeX: 300, timeO: 300, initialTime: 300, aiAgentId: null, customModelIr: null, botSide: null, mode: 'local' as 'local' | 'ai' | 'online' | 'custom_agent' }),

      makeMove: (sb, cell) => {
        const { game, gameWinner } = get();
        if (gameWinner !== null) return { ok: false, reason: 'game_over' };

        const result = gameEngineService.applyMove(game, sb, cell);
        if (!result.isValid) return { ok: false, reason: 'invalid_move' };
        set({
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

      startLocalGame: (nameX, nameO, timeSecs) =>
        set({
          game: initGame(),
          playerX: nameX,
          playerO: nameO,
          chatMessages: [],
          gameWinner: null,
          terminationReason: null,
          agentFailure: null,
          isActive: true,
          timeX: timeSecs ?? 300,
          timeO: timeSecs ?? 300,
          initialTime: timeSecs ?? 300,
          aiAgentId: null,
          customModelIr: null,
          botSide: null,
          mode: 'local',
        }),

      startAiGame: (nameX, agentId, timeSecs) =>
        set({
          game: initGame(),
          playerX: nameX,
          playerO: agentNameFromId(agentId),
          chatMessages: [],
          gameWinner: null,
          terminationReason: null,
          agentFailure: null,
          isActive: true,
          timeX: timeSecs,
          timeO: timeSecs,
          initialTime: timeSecs,
          aiAgentId: agentId,
          customModelIr: null,
          botSide: 'O',
          mode: 'ai',
        }),

      startCustomModelGame: (nameX, modelName, irJson, timeSecs) =>
        set({
          game: initGame(),
          playerX: nameX,
          playerO: modelName,
          chatMessages: [],
          gameWinner: null,
          terminationReason: null,
          agentFailure: null,
          isActive: true,
          timeX: timeSecs,
          timeO: timeSecs,
          initialTime: timeSecs,
          aiAgentId: null,
          customModelIr: irJson,
          botSide: 'O',
          mode: 'ai',
        }),

      startOnlineGame: (nameX, nameO, timeSecs) =>
        set({
          game: initGame(),
          playerX: nameX,
          playerO: nameO,
          chatMessages: [],
          gameWinner: null,
          terminationReason: null,
          agentFailure: null,
          isActive: true,
          timeX: timeSecs ?? 300,
          timeO: timeSecs ?? 300,
          initialTime: timeSecs ?? 300,
          aiAgentId: null,
          customModelIr: null,
          botSide: null,
          mode: 'online',
        }),

      startAgentGame: (nameX, agentName, timeSecs) =>
        set({
          game: initGame(),
          playerX: nameX,
          playerO: agentName,
          chatMessages: [],
          gameWinner: null,
          terminationReason: null,
          agentFailure: null,
          isActive: true,
          timeX: timeSecs ?? 300,
          timeO: timeSecs ?? 300,
          initialTime: timeSecs ?? 300,
          aiAgentId: null,
          customModelIr: null,
          botSide: 'O',
          mode: 'custom_agent',
        }),

      tickTimer: () => {
        const { game, initialTime, gameWinner, mode } = get();
        if (gameWinner !== null) return;
        if (initialTime === 9999) return;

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
