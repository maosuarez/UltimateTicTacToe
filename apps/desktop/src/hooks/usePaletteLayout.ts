// usePaletteLayout.ts — width (drag-resizable) and collapsed state of the
// BlockPalette. Per-viewer UI preference, persisted in localStorage like
// usePaletteCollapse; no store needed.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';

const STORAGE_KEY = 'ai-builder.palette-layout';
export const PALETTE_MIN_WIDTH = 240;
export const PALETTE_MAX_WIDTH = 640;
export const PALETTE_DEFAULT_WIDTH = 340;
const KEY_STEP = 24;

interface LayoutState {
  width: number;
  collapsed: boolean;
}

export function clampPaletteWidth(width: number): number {
  if (!Number.isFinite(width)) return PALETTE_DEFAULT_WIDTH;
  return Math.round(Math.min(PALETTE_MAX_WIDTH, Math.max(PALETTE_MIN_WIDTH, width)));
}

function readStored(): LayoutState {
  const fallback: LayoutState = { width: PALETTE_DEFAULT_WIDTH, collapsed: false };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return fallback;
    const { width, collapsed } = parsed as Partial<Record<keyof LayoutState, unknown>>;
    return {
      width: typeof width === 'number' ? clampPaletteWidth(width) : fallback.width,
      collapsed: collapsed === true,
    };
  } catch {
    return fallback;
  }
}

export interface PaletteLayout {
  width: number;
  collapsed: boolean;
  resizing: boolean;
  toggleCollapsed: () => void;
  resetWidth: () => void;
  onResizeStart: (e: ReactPointerEvent) => void;
  onResizeKey: (e: ReactKeyboardEvent) => void;
}

export function usePaletteLayout(): PaletteLayout {
  const [layout, setLayout] = useState<LayoutState>(readStored);
  const [resizing, setResizing] = useState(false);
  const drag = useRef<{ startX: number; startWidth: number } | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
    } catch {
      // Storage unavailable: the layout still works for this session.
    }
  }, [layout]);

  useEffect(() => {
    if (!resizing) return;
    const onMove = (e: PointerEvent): void => {
      const d = drag.current;
      if (d) setLayout((l) => ({ ...l, width: clampPaletteWidth(d.startWidth + e.clientX - d.startX) }));
    };
    const onUp = (): void => {
      drag.current = null;
      setResizing(false);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [resizing]);

  const onResizeStart = useCallback(
    (e: ReactPointerEvent) => {
      e.preventDefault();
      drag.current = { startX: e.clientX, startWidth: layout.width };
      setResizing(true);
    },
    [layout.width],
  );

  const onResizeKey = useCallback((e: ReactKeyboardEvent) => {
    const delta = e.key === 'ArrowLeft' ? -KEY_STEP : e.key === 'ArrowRight' ? KEY_STEP : 0;
    if (delta === 0) return;
    e.preventDefault();
    setLayout((l) => ({ ...l, width: clampPaletteWidth(l.width + delta) }));
  }, []);

  const toggleCollapsed = useCallback(() => setLayout((l) => ({ ...l, collapsed: !l.collapsed })), []);
  const resetWidth = useCallback(() => setLayout((l) => ({ ...l, width: PALETTE_DEFAULT_WIDTH })), []);

  return { ...layout, resizing, toggleCollapsed, resetWidth, onResizeStart, onResizeKey };
}
