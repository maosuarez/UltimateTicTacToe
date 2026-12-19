import { useEffect, useRef } from 'react';
import type { ScreenName } from '@ultimate-tricki/types';

export interface ShortcutBinding {
  screen: ScreenName;
  key: string;
  /** Physical key of the chorded alternative (`Alt+<digit>`), matched on `event.code`. */
  altCode?: string;
  labelKey: string;
}

/** Navigation hotkeys; also rendered by the shortcuts guide overlay. */
export const NAV_SHORTCUTS: readonly ShortcutBinding[] = [
  { screen: 'home', key: 'h', altCode: 'Digit1', labelKey: 'nav.home' },
  { screen: 'game', key: 'p', altCode: 'Digit2', labelKey: 'nav.play' },
  { screen: 'create', key: 'c', altCode: 'Digit3', labelKey: 'nav.createGame' },
  { screen: 'join', key: 'j', altCode: 'Digit4', labelKey: 'nav.joinGame' },
  { screen: 'achievements', key: 'a', altCode: 'Digit5', labelKey: 'nav.achievements' },
  { screen: 'ranking', key: 'r', altCode: 'Digit6', labelKey: 'nav.ranking' },
  { screen: 'settings', key: 's', labelKey: 'nav.settings' },
];

export type ShortcutAction = { kind: 'navigate'; screen: ScreenName } | { kind: 'toggle-guide' };

type ShortcutKeyEvent = Pick<KeyboardEvent, 'key' | 'code' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>;

/** True when the element captures typed text, so single-key shortcuts must not fire. */
export function isTextEntryElement(el: Element | null): boolean {
  if (!el) return false;
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true;
  if (el instanceof HTMLInputElement) return true;
  return el instanceof HTMLElement && (el.isContentEditable || el.getAttribute('contenteditable') === 'true');
}

/** Pure key → action resolver. */
export function resolveShortcut(e: ShortcutKeyEvent): ShortcutAction | null {
  if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) return { kind: 'toggle-guide' };
  if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key === ',') return { kind: 'navigate', screen: 'settings' };
  if (e.altKey && !e.ctrlKey && !e.metaKey) {
    const hit = NAV_SHORTCUTS.find((b) => b.altCode !== undefined && b.altCode === e.code);
    return hit ? { kind: 'navigate', screen: hit.screen } : null;
  }
  if (e.ctrlKey || e.metaKey || e.shiftKey) return null;
  const hit = NAV_SHORTCUTS.find((b) => b.key === e.key.toLowerCase());
  return hit ? { kind: 'navigate', screen: hit.screen } : null;
}

export interface GlobalShortcutsOptions {
  /** False while a blocking dialog owns the keyboard. */
  enabled: boolean;
  onNavigate: (screen: ScreenName) => void;
  onToggleGuide: () => void;
}

/** Global screen-navigation hotkeys, bypassed while typing or when a modal dialog is open. */
export function useGlobalShortcuts({ enabled, onNavigate, onToggleGuide }: GlobalShortcutsOptions): void {
  const handlers = useRef({ onNavigate, onToggleGuide });
  handlers.current = { onNavigate, onToggleGuide };

  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.defaultPrevented || e.repeat) return;
      const target = e.target instanceof Element ? e.target : null;
      if (isTextEntryElement(target) || isTextEntryElement(document.activeElement)) return;
      // The shortcuts guide is the one dialog that the global keys may still close.
      if (document.querySelector('[aria-modal="true"]:not([data-shortcuts-guide])')) return;
      const action = resolveShortcut(e);
      if (!action) return;
      e.preventDefault();
      if (action.kind === 'toggle-guide') handlers.current.onToggleGuide();
      else handlers.current.onNavigate(action.screen);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}
