'use client';

import { useEffect, useRef } from 'react';

interface CreateShortcuts {
  onCreate: () => void;
  onCancel: () => void;
  createDisabled: boolean;
  /** Another window owns the keyboard. */
  blocked: boolean;
}

/** Ctrl/⌘ + Enter creates the game and Esc leaves, always with the latest choices. */
export function useCreateShortcuts(shortcuts: CreateShortcuts): void {
  const latest = useRef(shortcuts);
  latest.current = shortcuts;
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      const { onCreate, onCancel, createDisabled, blocked } = latest.current;
      if (blocked || e.defaultPrevented || document.querySelector('[aria-modal="true"]')) return;
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (!createDisabled) onCreate();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);
}
