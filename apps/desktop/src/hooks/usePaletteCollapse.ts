// usePaletteCollapse.ts — remembers which BlockPalette categories are open.
// BlockPalette unmounts whenever App navigates away from the AI Builder /
// Laboratory screens (aiBuilderStore uses a module-level Zustand store for
// canvas state for the same reason), so plain component state would not
// survive a round trip. This is simpler, per-viewer UI state rather than
// domain state, so localStorage is enough — no store needed.

import { useCallback, useState } from 'react';

const STORAGE_KEY = 'ai-builder.palette-open';

/** Sensible default: the everyday categories start open, the advanced ones collapsed. */
const DEFAULT_OPEN: Record<string, boolean> = {
  events: true,
  sensors: true,
  logic: true,
  actions: true,
  deciders: false,
  scorers: false,
};

function readStored(): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_OPEN;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return DEFAULT_OPEN;
    return { ...DEFAULT_OPEN, ...(parsed as Record<string, boolean>) };
  } catch {
    return DEFAULT_OPEN;
  }
}

export interface PaletteCollapse {
  isOpen: (key: string) => boolean;
  toggle: (key: string) => void;
}

export function usePaletteCollapse(): PaletteCollapse {
  const [open, setOpen] = useState<Record<string, boolean>>(readStored);

  const toggle = useCallback((key: string) => {
    setOpen((prev) => {
      const next = { ...prev, [key]: !(prev[key] ?? DEFAULT_OPEN[key] ?? true) };
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Private browsing / storage disabled: the toggle still works for this session.
      }
      return next;
    });
  }, []);

  const isOpen = useCallback((key: string) => open[key] ?? DEFAULT_OPEN[key] ?? true, [open]);

  return { isOpen, toggle };
}
