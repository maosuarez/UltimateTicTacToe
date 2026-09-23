// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, renderHook } from '@testing-library/react';
import { resolveShortcut, useGlobalShortcuts } from '@/hooks/useGlobalShortcuts';

const key = (k: string, init: Partial<KeyboardEventInit> = {}) => ({
  key: k, code: '', altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, ...init,
});

describe('resolveShortcut', () => {
  it.each([
    ['h', 'home'], ['p', 'game'], ['c', 'create'], ['j', 'join'],
    ['a', 'achievements'], ['r', 'ranking'], ['s', 'settings'],
  ])('maps %s to %s', (k, screen) => {
    expect(resolveShortcut(key(k))).toEqual({ kind: 'navigate', screen });
  });

  it('maps Alt+digit chords by physical key and Ctrl+, to settings', () => {
    expect(resolveShortcut(key('¡', { altKey: true, code: 'Digit1' }))).toEqual({ kind: 'navigate', screen: 'home' });
    expect(resolveShortcut(key('2', { altKey: true, code: 'Digit2' }))).toEqual({ kind: 'navigate', screen: 'game' });
    expect(resolveShortcut(key(',', { ctrlKey: true }))).toEqual({ kind: 'navigate', screen: 'settings' });
  });

  it('maps ? to the guide toggle', () => {
    expect(resolveShortcut(key('?', { shiftKey: true, code: 'Slash' }))).toEqual({ kind: 'toggle-guide' });
  });

  it('ignores modified letters and unbound keys', () => {
    expect(resolveShortcut(key('c', { ctrlKey: true }))).toBeNull();
    expect(resolveShortcut(key('H', { shiftKey: true }))).toBeNull();
    expect(resolveShortcut(key('x'))).toBeNull();
    expect(resolveShortcut(key('7', { altKey: true, code: 'Digit7' }))).toBeNull();
  });
});

describe('useGlobalShortcuts', () => {
  afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
  });

  const setup = (enabled = true) => {
    const onNavigate = vi.fn();
    const onToggleGuide = vi.fn();
    renderHook(() => useGlobalShortcuts({ enabled, onNavigate, onToggleGuide }));
    return { onNavigate, onToggleGuide };
  };

  it('dispatches navigation and guide toggle from window keydown', () => {
    const { onNavigate, onToggleGuide } = setup();
    fireEvent.keyDown(window, { key: 'p' });
    fireEvent.keyDown(window, { key: '?', shiftKey: true });
    expect(onNavigate).toHaveBeenCalledWith('game');
    expect(onToggleGuide).toHaveBeenCalledTimes(1);
  });

  it.each(['input', 'textarea'])('is suppressed while typing in a <%s>', (tag) => {
    const { onNavigate, onToggleGuide } = setup();
    const field = document.createElement(tag);
    document.body.appendChild(field);
    field.focus();
    fireEvent.keyDown(field, { key: 'h' });
    fireEvent.keyDown(field, { key: '?', shiftKey: true });
    expect(onNavigate).not.toHaveBeenCalled();
    expect(onToggleGuide).not.toHaveBeenCalled();
  });

  it('is suppressed while a modal dialog is open or when disabled', () => {
    const { onNavigate } = setup();
    const dialog = document.createElement('div');
    dialog.setAttribute('aria-modal', 'true');
    document.body.appendChild(dialog);
    fireEvent.keyDown(window, { key: 'h' });
    expect(onNavigate).not.toHaveBeenCalled();

    cleanup();
    document.body.innerHTML = '';
    const disabled = setup(false);
    fireEvent.keyDown(window, { key: 'h' });
    expect(disabled.onNavigate).not.toHaveBeenCalled();
  });
});
