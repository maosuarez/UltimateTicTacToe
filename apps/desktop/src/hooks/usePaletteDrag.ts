// usePaletteDrag.ts — drag a palette block onto the canvas using pointer
// events. HTML5 drag-and-drop is avoided on purpose: Tauri's native file-drop
// handler (enabled by default) swallows it inside the Windows webview.
// A press that barely moves is left to the button's normal `onClick`.

import { useCallback, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { IrNodeType } from '@ultimate-tricki/types';

const DRAG_THRESHOLD_PX = 5;

export interface PaletteDragState {
  type: IrNodeType;
  x: number;
  y: number;
}

export function usePaletteDrag(onDrop: (type: IrNodeType, clientX: number, clientY: number) => void) {
  const [drag, setDrag] = useState<PaletteDragState | null>(null);
  const suppressClick = useRef(false);

  const startDrag = useCallback(
    (type: IrNodeType, e: ReactPointerEvent) => {
      if (e.button !== 0) return;
      const startX = e.clientX;
      const startY = e.clientY;
      let moved = false;

      const onMove = (ev: PointerEvent) => {
        if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) < DRAG_THRESHOLD_PX) return;
        moved = true;
        setDrag({ type, x: ev.clientX, y: ev.clientY });
      };
      const onEnd = (ev: PointerEvent) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onEnd);
        window.removeEventListener('pointercancel', onEnd);
        setDrag(null);
        if (!moved) return;
        // The click that follows a drag release must not also add a block.
        suppressClick.current = true;
        setTimeout(() => (suppressClick.current = false), 0);
        if (ev.type === 'pointerup') onDrop(type, ev.clientX, ev.clientY);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onEnd);
      window.addEventListener('pointercancel', onEnd);
    },
    [onDrop],
  );

  /** True when the click event is the tail of a drag and should be ignored. */
  const wasDrag = useCallback(() => suppressClick.current, []);

  return { drag, startDrag, wasDrag };
}
