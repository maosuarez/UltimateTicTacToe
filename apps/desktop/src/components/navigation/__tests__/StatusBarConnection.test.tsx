// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import '@/services/i18n';
import { useNetworkStore } from '@/stores/network.store';
import { StatusBarConnection, statusBarPill } from '../StatusBarConnection';

afterEach(() => { cleanup(); useNetworkStore.getState().reset(); });

const label = (): string => screen.getByTestId('statusbar-connection').textContent ?? '';

describe('StatusBarConnection', () => {
  it('shows the account, not "Online", when there is no room or match', () => {
    render(<StatusBarConnection signedIn guest={false} />);
    expect(label()).toBe('Signed in');
    cleanup();
    render(<StatusBarConnection signedIn={false} guest />);
    expect(label()).toBe('Guest');
  });

  it('follows the connection of the room', () => {
    useNetworkStore.setState({ roomCode: 'ABC-DEF', status: 'connecting' });
    render(<StatusBarConnection signedIn guest={false} />);
    expect(label()).toBe('Connecting…');
    act(() => useNetworkStore.setState({ status: 'connected' }));
    expect(label()).toBe('Online');
    act(() => useNetworkStore.setState({ status: 'disconnected' }));
    expect(label()).toBe('Reconnecting…');
    act(() => useNetworkStore.setState({ status: 'error', failure: 'broker' }));
    expect(label()).toBe('Offline');
  });

  it('a local game does not claim to be online', () => {
    expect(statusBarPill(true, false, null).labelKey).not.toBe('connection.online');
  });
});
