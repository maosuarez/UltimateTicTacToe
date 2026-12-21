// @vitest-environment jsdom
import '@/services/i18n';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { useNetworkStore } from '@/stores/network.store';
import { MatchStatusCard } from '../MatchStatusCard';
import { matchStatus } from '@/utils/matchStatus';

afterEach(() => { cleanup(); useNetworkStore.getState().reset(); });

const text = (): string => screen.getByTestId('match-status').textContent ?? '';
const NEVER = [/local mode/i, /\d+ ?ms/i, /zero latency/i];

describe('MatchStatusCard', () => {
  it('local game: says it is local and invents nothing', () => {
    render(<MatchStatusCard mode="local" opponent="Player O" />);
    expect(text()).toContain('Local match');
    expect(text()).toContain('Two players on this device');
    expect(text()).not.toMatch(/online|latency|\d+ ?ms|connected/i);
  });

  it('AI game: names the opponent and that it runs here', () => {
    render(<MatchStatusCard mode="ai" opponent="Flat MC" />);
    expect(text()).toContain('Against the AI');
    expect(text()).toContain('Flat MC plays on this device');
  });

  it('custom agent game', () => {
    render(<MatchStatusCard mode="custom_agent" opponent="My agent" />);
    expect(text()).toContain('Against a custom agent');
    expect(text()).not.toMatch(/online/i);
  });

  it('online game: never says local, shows the real state and no latency', () => {
    useNetworkStore.setState({ status: 'connected' });
    render(<MatchStatusCard mode="online" opponent="Bea" />);
    expect(text()).toContain('Online match');
    expect(text()).toContain('Connected');
    for (const re of NEVER) expect(text()).not.toMatch(re);
  });

  it('online game follows the connection: reconnecting, lost, opponent away, back', () => {
    useNetworkStore.setState({ status: 'connected' });
    render(<MatchStatusCard mode="online" opponent="Bea" />);
    act(() => useNetworkStore.setState({ status: 'disconnected' }));
    expect(text()).toContain('Reconnecting…');
    act(() => useNetworkStore.setState({ status: 'error' }));
    expect(text()).toContain('Connection lost');
    act(() => useNetworkStore.setState({ status: 'connected', opponentAway: true }));
    expect(text()).toContain('Opponent disconnected');
    act(() => useNetworkStore.setState({ opponentAway: false }));
    expect(text()).toContain('Connected');
  });
});

describe('matchStatus', () => {
  const base = { opponent: 'Bea', status: 'connected' as const, failure: null, opponentAway: false };
  it('treats a failed room as lost and a fresh connection as connecting', () => {
    expect(matchStatus({ ...base, mode: 'online', failure: 'broker' }).link).toBe('lost');
    expect(matchStatus({ ...base, mode: 'online', status: 'idle' }).link).toBe('connecting');
  });
  it('has no connection state off line', () => {
    expect(matchStatus({ ...base, mode: 'ai' }).link).toBeNull();
  });
});
