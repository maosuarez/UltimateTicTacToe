'use client';

// useDialogFocus.ts — Keyboard behavior of a modal dialog while it is mounted:
// focus moves inside (to its first control, or to the dialog itself) and stays
// there, Escape closes it when it can be dismissed, and the element that
// opened it gets the focus back.

import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Open dialogs, the last one on top: only that one owns the keyboard. */
const stack: object[] = [];

/**
 * `onClose` is left out for a dialog that cannot be dismissed. `focusSelf`
 * focuses the dialog itself instead of its first control, so that a repeated
 * key press cannot confirm it.
 */
export function useDialogFocus<T extends HTMLElement>(onClose?: () => void, focusSelf = false): RefObject<T | null> {
  const ref = useRef<T>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const me = {};
    stack.push(me);
    const opener = document.activeElement;
    const focusable = (): HTMLElement[] => [...(ref.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
    // A control that asked for focus itself (autoFocus) keeps it.
    if (focusSelf) ref.current?.focus();
    else if (!ref.current?.contains(document.activeElement)) focusable()[0]?.focus();

    const handleKeyDown = (e: KeyboardEvent): void => {
      if (stack[stack.length - 1] !== me) return;
      if (e.key === 'Escape' && closeRef.current) {
        e.preventDefault();
        e.stopPropagation();
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = focusable();
      if (items.length === 0) {
        e.preventDefault();
        ref.current?.focus();
        return;
      }
      const outside = !ref.current?.contains(document.activeElement) || document.activeElement === ref.current;
      const edge = e.shiftKey ? items[0] : items[items.length - 1];
      if (!outside && document.activeElement !== edge) return;
      e.preventDefault();
      (e.shiftKey ? items[items.length - 1] : items[0]).focus();
    };
    // Capture phase, so that page-level Escape handlers do not also fire.
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      stack.splice(stack.indexOf(me), 1);
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [focusSelf]);

  return ref;
}
