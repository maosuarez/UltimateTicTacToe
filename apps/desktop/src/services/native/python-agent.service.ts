import type {
  FileOutcome,
  PythonAgentInfo,
  PythonAgentMove,
  PythonGameStatePayload,
} from '@/types/agent.types';
import { getLocalTransport } from '@/services/transport/localTransport';

/**
 * Wraps the IPC commands for Python agent subprocess management.
 * Components and stores must never call IPC directly — go through here.
 */
export const pythonAgentService = {
  /** Returns all `.py` agents discovered in `~/.tricki/agents/`. */
  listAgents(): Promise<PythonAgentInfo[]> {
    return getLocalTransport().invoke<PythonAgentInfo[]>('list_python_agents');
  },

  /**
   * Spawns the Python agent called `agentName` (`PythonAgentInfo.name`).
   * Returns an opaque session ID used in subsequent calls.
   */
  startSession(agentName: string): Promise<string> {
    return getLocalTransport().invoke<string>('start_python_agent_session', { agentName });
  },

  /**
   * Sends `gameState` to the Python agent identified by `sessionId`.
   * The backend enforces a hard timeout.
   */
  makeMove(
    sessionId: string,
    gameState: PythonGameStatePayload,
  ): Promise<PythonAgentMove> {
    return getLocalTransport().invoke<PythonAgentMove>('python_agent_make_move', { sessionId, gameState });
  },

  /**
   * Terminates the Python agent subprocess and removes the session.
   * Call this when the game ends or the user leaves the page.
   */
  endSession(sessionId: string): Promise<void> {
    return getLocalTransport().invoke<void>('end_python_agent_session', { sessionId });
  },

  /**
   * Copies the bundled agent template to `~/.tricki/agents/agent-template.py`.
   * Returns the absolute path to the written file.
   */
  copyTemplate(): Promise<string> {
    return getLocalTransport().invoke<string>('copy_agent_template');
  },

  /** Returns the absolute resolved path to `~/.tricki/agents/`. */
  getAgentsDir(): Promise<string> {
    return getLocalTransport().invoke<string>('get_agents_dir_path');
  },

  /** Opens `~/.tricki/agents/` in the OS file manager. */
  openAgentsFolder(): Promise<void> {
    return getLocalTransport().invoke<void>('open_agents_folder');
  },

  /** Lets the user pick a `.py` file and copies it into `~/.tricki/agents/`. `language` is for the native replace dialog. */
  importAgent(language: string): Promise<FileOutcome> {
    return getLocalTransport().invoke<FileOutcome>('import_python_agent', { language });
  },

  /** Lets the user pick where to save the bundled agent template. */
  saveTemplate(): Promise<FileOutcome> {
    return getLocalTransport().invoke<FileOutcome>('save_agent_template');
  },
};
