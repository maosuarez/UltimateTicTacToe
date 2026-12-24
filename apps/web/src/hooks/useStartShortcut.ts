'use client';

import { useEffect, useRef } from 'react';

/** True when the element captures typed text, so single-key shortcuts must not fire. */
function isTextEntryElement(el: Element | null): boolean {
  if (!el) return false;
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true;
  if (el instanceof HTMLInputElement) return true;
  return el instanceof HTMLElement && (el.isContentEditable || el.getAttribute('contenteditable') === 'true');
}

/** Elements that already act on Enter themselves (a focused Start Match would run twice). */
const HANDLES_ENTER = 'button, a[href], summary, [role="button"], [role="menuitem"], [role="link"]';

/**
 * Runs `onStart` on Enter while `enabled`, unless the key belongs to something
 * else: a text field, a focused button or link, or an open dialog.
 */
export function useStartShortcut(enabled: boolean, onStart: () => void): void {
  const start = useRef(onStart);
  start.current = onStart;

  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Enter' || e.defaultPrevented || e.repeat) return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      const target = e.target instanceof Element ? e.target : null;
      const focused = document.activeElement;
      if (isTextEntryElement(target) || isTextEntryElement(focused)) return;
      if (target?.closest(HANDLES_ENTER) || focused?.closest(HANDLES_ENTER)) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      e.preventDefault();
      start.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}
