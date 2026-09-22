import { afterEach, describe, expect, it, vi } from 'vitest';
import { setLocalTransport } from '@/services/transport/localTransport';
import { agentService } from '@/services/native/agent.service';

afterEach(() => setLocalTransport(null));

const transportReturning = (value: unknown) => {
  const invoke = vi.fn().mockResolvedValue(value);
  setLocalTransport({ isNative: true, invoke });
  return invoke;
};

describe('agentService.startCustomModelSession', () => {
  it('invokes start_custom_model_session with the IR JSON and returns the session id', async () => {
    const invoke = transportReturning('session-1');
    await expect(agentService.startCustomModelSession('{"a":1}')).resolves.toBe('session-1');
    expect(invoke).toHaveBeenCalledWith('start_custom_model_session', { irJson: '{"a":1}' });
  });

  it('rejects when there is no native runtime (browser fallback answers undefined)', async () => {
    transportReturning(undefined);
    await expect(agentService.startCustomModelSession('{}')).rejects.toThrow(/desktop application/);
  });

  it('propagates a Rust-side validation error', async () => {
    const invoke = vi.fn().mockRejectedValue('invalid model: root must output a selector');
    setLocalTransport({ isNative: true, invoke });
    await expect(agentService.startCustomModelSession('{}')).rejects.toBe('invalid model: root must output a selector');
  });
});
