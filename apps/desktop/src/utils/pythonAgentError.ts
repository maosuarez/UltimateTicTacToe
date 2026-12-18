import { PYTHON_AGENT_ERROR_KINDS } from '@/types/agent.types';
import type { AgentFailure, PythonAgentError } from '@/types/agent.types';

/** Narrows the rejection of a Python agent session command. */
export function isPythonAgentError(err: unknown): err is PythonAgentError {
  if (typeof err !== 'object' || err === null || !('kind' in err) || !('message' in err)) return false;
  return PYTHON_AGENT_ERROR_KINDS.some((kind) => kind === err.kind) && typeof err.message === 'string';
}

/** Message of any rejected Python agent call (typed error, Error or string). */
export function pythonAgentErrorMessage(err: unknown): string {
  return isPythonAgentError(err) || err instanceof Error ? err.message : String(err);
}

/** Failure shown to the user for any rejected agent move request. */
export function toAgentFailure(err: unknown): AgentFailure {
  if (isPythonAgentError(err)) return { kind: err.kind, message: err.message, stderrTail: err.stderrTail };
  return { kind: 'engine_error', message: pythonAgentErrorMessage(err), stderrTail: null };
}
