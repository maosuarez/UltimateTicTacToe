// Python agent types — mirrors src-tauri/src/agents/loader.rs + executor.rs.
// Kept separate from agent.ts which covers the built-in Rust agent contract.

export interface PythonAgentInfo {
  /** Agent name: filename without the `.py` extension. */
  name: string;
  /** Absolute path to the `.py` file. */
  path: string;
  /** Filename with extension, e.g. `my_agent.py`. */
  filename: string;
}

/** Result of the commands that write a file picked in a native dialog. */
export type FileOutcome = { status: 'saved'; path: string } | { status: 'cancelled' };

/** Game state sent to the Python agent subprocess. */
export interface PythonGameStatePayload {
  board: number[][];
  activeSubboard: [number, number] | null;
  /** 1 = X, -1 = O */
  player: 1 | -1;
  validMoves: [number, number][];
}

/** Move returned by the Python agent subprocess. */
export interface PythonAgentMove {
  macroRow: number;
  macroCol: number;
}

export const PYTHON_AGENT_ERROR_KINDS = [
  /** No answer within the move limit. Ends the session: the agent forfeits. */
  'timeout',
  /** The process exited. Ends the session. */
  'crashed',
  /** User code raised; the session is still usable. */
  'agentException',
  /** The answer is not a usable move; the session is still usable. */
  'invalidResponse',
  /** The session had already ended. */
  'sessionTerminated',
  'spawnFailed',
] as const;

export type PythonAgentErrorKind = (typeof PYTHON_AGENT_ERROR_KINDS)[number];

/** Rejection value of the Python agent session commands. */
export interface PythonAgentError {
  kind: PythonAgentErrorKind;
  message: string;
  /** Last output of the agent (stderr, `print()`) and its traceback. */
  stderrTail: string | null;
}

/** Why an agent of any type (Python, built-in, custom model) lost by not moving. */
export interface AgentFailure {
  /** `invalid_move`: rejected by the game engine. `engine_error`: the Rust engine failed. */
  kind: PythonAgentErrorKind | 'invalid_move' | 'engine_error';
  message: string;
  stderrTail: string | null;
}

/** Outcome of `gameStore.makeMove`. */
export type MakeMoveResult = { ok: true } | { ok: false; reason: 'game_over' | 'invalid_move' };

/** Client-side record of an active Python agent session. */
export interface PythonAgentSession {
  sessionId: string;
  agentName: string;
  startedAt: string;
}
