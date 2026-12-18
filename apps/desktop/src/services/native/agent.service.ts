import type { AgentMeta, AgentMove, AstTurn } from '@/types/agent';
import type { GameState } from '@ultimate-tricki/types';
import { getLocalTransport } from '@/services/transport/localTransport';

/** Narrows a raw IPC response to a move, so no response needs an unchecked cast. */
function isAstTurn(value: unknown): value is AstTurn {
  if (typeof value !== 'object' || value === null) return false;
  const { sb, cell, timedOut } = value as Record<'sb' | 'cell' | 'timedOut', unknown>;
  return typeof sb === 'number' && typeof cell === 'number' && typeof timedOut === 'boolean';
}

/**
 * Wraps the IPC / environment commands that form the agent contract.
 * Components and stores must never call `invoke` directly — go through here.
 */
export const agentService = {
  /** Returns all agents available to start a session with. */
  listAgents(): Promise<AgentMeta[]> {
    return getLocalTransport().invoke<AgentMeta[]>('list_agents');
  },

  /**
   * Opens a session for the given agent. Returns an opaque session ID that
   * must be passed to every subsequent call for this game.
   */
  startSession(agentId: string): Promise<string> {
    return getLocalTransport().invoke<string>('start_agent_session', { agentId });
  },

  /**
   * Opens a session for a custom model given as serialized IR (unsigned is fine),
   * without registering or saving it. Rejects if Rust rejects the IR. The session
   * is driven by `requestMove` and closed with `stopSession`, like any other.
   */
  async startCustomModelSession(irJson: string): Promise<string> {
    const sessionId = await getLocalTransport().invoke<unknown>('start_custom_model_session', { irJson });
    // The browser fallback transport answers unknown commands with `undefined`.
    if (typeof sessionId !== 'string') throw new Error('Custom AI models require the desktop application.');
    return sessionId;
  },

  /**
   * Evaluates a custom model's IR once against `gameState` and resolves with
   * the move it picks. Stateless — no session is opened, so there is nothing
   * to stop afterwards. Used by the AI Laboratory's "Test Brain" mini-match,
   * which steps a board forward one turn at a time.
   *
   * Rejects if Rust rejects the IR (malformed, invalid, or a v2 node kind in a
   * v1 model). Unsigned IR is fine. With the `seed` of a game, the move is the
   * one every device plays in that position; without it, the seed is random.
   */
  async executeAstTurn(irJson: string, gameState: GameState, deadlineMs = 2_000, seed?: number): Promise<AstTurn> {
    const move = await getLocalTransport().invoke<unknown>('execute_ast_turn', {
      irJson, gameState, deadlineMs, ...(seed === undefined ? {} : { seed }),
    });
    // The browser fallback transport answers unknown commands with `undefined`.
    if (!isAstTurn(move)) throw new Error('Testing a custom AI requires the desktop application.');
    return move;
  },

  /**
   * Asks the agent to choose a move for `gameState`.
   * `deadlineMs` is a soft budget in milliseconds (default: 2000).
   * The Rust engine enforces a hard timeout above this value.
   */
  requestMove(
    sessionId: string,
    gameState: GameState,
    deadlineMs = 2_000,
  ): Promise<AgentMove> {
    return getLocalTransport().invoke<AgentMove>('request_move', { sessionId, gameState, deadlineMs });
  },

  /**
   * Closes the session. Call this when the game ends or the player leaves,
   * regardless of outcome — it frees the agent's resources on the Rust side.
   */
  stopSession(sessionId: string): Promise<void> {
    return getLocalTransport().invoke<void>('stop_agent_session', { sessionId });
  },
};
