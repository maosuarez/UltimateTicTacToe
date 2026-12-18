import { describe, expect, it } from 'vitest';
import { isPythonAgentError, pythonAgentErrorMessage } from '../pythonAgentError';

describe('pythonAgentError', () => {
  it('recognizes the typed IPC error', () => {
    const err = { kind: 'timeout', message: 'agent did not respond within 5 s', stderrTail: null };
    expect(isPythonAgentError(err)).toBe(true);
    expect(pythonAgentErrorMessage(err)).toBe('agent did not respond within 5 s');
  });

  it('falls back to Error and string rejections', () => {
    expect(isPythonAgentError({ kind: 'other', message: 'x' })).toBe(false);
    expect(pythonAgentErrorMessage(new Error('no transport'))).toBe('no transport');
    expect(pythonAgentErrorMessage('plain')).toBe('plain');
  });
});
