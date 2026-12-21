// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { useSettingsStore } from '@/stores/settingsStore';
import { useResign } from '@/hooks/useResign';
import i18n from '@/services/i18n';
import { FlagModal, resignText } from '../FlagModal';

beforeEach(() => {
  useGameStore.getState().resetGame();
  useNetworkStore.getState().reset();
  useSettingsStore.setState({ confirmResign: true });
});
afterEach(cleanup);

describe('resign text', () => {
  it('local and AI games end without a rating penalty', () => {
    expect(resignText(i18n.t, false, false)).toBe('The match will end without rating penalty.');
  });

  it('a rated online match says the rating changes, and only for the one who resigns', () => {
    expect(resignText(i18n.t, true, true)).toMatch(/you lose.*rating changes/i);
    expect(resignText(i18n.t, true, true)).not.toMatch(/both players/i);
  });

  it('a casual online match says ratings stay the same', () => {
    expect(resignText(i18n.t, true, false)).toMatch(/casual.*stay the same/i);
  });

  it('the dialog follows the real rating of the room', () => {
    useGameStore.setState({ mode: 'online' });
    useNetworkStore.setState({ rated: false, myUserId: 'a', opponentUserId: 'b', players: [] });
    render(<FlagModal onClose={vi.fn()} onResign={vi.fn()} />);
    expect(screen.getByRole('dialog')).toHaveTextContent(/casual/i);
    cleanup();
    useNetworkStore.setState({ rated: true });
    render(<FlagModal onClose={vi.fn()} onResign={vi.fn()} />);
    expect(screen.getByRole('dialog')).toHaveTextContent(/your rating changes/i);
  });

  it('Resign and Cancel call their handlers', () => {
    const onClose = vi.fn(); const onResign = vi.fn();
    render(<FlagModal onClose={onClose} onResign={onResign} />);
    fireEvent.click(screen.getByRole('button', { name: 'Resign' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onResign).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('Confirm resignation setting', () => {
  const setup = () => {
    const o = { navigate: vi.fn(), sendResign: vi.fn(), closeDialog: vi.fn(), openDialog: vi.fn() };
    const { result } = renderHook(() => useResign(o));
    return { ...o, result };
  };

  it.each(['local', 'ai', 'custom_agent'] as const)('%s game with the setting on asks first', (mode) => {
    useGameStore.setState({ mode, isActive: true });
    const { result, openDialog, navigate } = setup();
    act(() => result.current.requestResign());
    expect(openDialog).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
    expect(useGameStore.getState().isActive).toBe(true);
  });

  it.each(['local', 'ai', 'custom_agent'] as const)('%s game with the setting off ends without asking', (mode) => {
    useSettingsStore.setState({ confirmResign: false });
    useGameStore.setState({ mode, isActive: true });
    const { result, openDialog, navigate, sendResign } = setup();
    act(() => result.current.requestResign());
    expect(openDialog).not.toHaveBeenCalled();
    expect(sendResign).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('home');
    expect(useGameStore.getState().isActive).toBe(false);
  });

  it.each([true, false])('online game always asks (setting %s) and resigns on the server only after confirming', (confirm) => {
    useSettingsStore.setState({ confirmResign: confirm });
    useGameStore.setState({ mode: 'online', isActive: true });
    const { result, openDialog, sendResign, navigate } = setup();
    act(() => result.current.requestResign());
    expect(openDialog).toHaveBeenCalledTimes(1);
    expect(sendResign).not.toHaveBeenCalled();
    act(() => result.current.resign());
    expect(sendResign).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
    expect(useGameStore.getState().isActive).toBe(true);
  });
});
