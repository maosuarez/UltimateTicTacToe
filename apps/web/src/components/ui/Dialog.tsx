'use client';

import type { CSSProperties, ReactNode } from 'react';
import { useDialogFocus } from '@/hooks/useDialogFocus';

interface DialogProps {
  label: string;
  onClose: () => void;
  /** `match` covers the match only, where there is room for it; `window` covers everything. */
  over?: 'window' | 'match';
  /** Focus the dialog itself instead of its first control, so that a repeated key press does not trigger it. */
  focusSelf?: boolean;
  backdropTestId?: string;
  blur?: number;
  width: string;
  style?: CSSProperties;
  children: ReactNode;
}

/** Modal dialog: keeps the focus inside, and closes on Escape and on a click outside. */
export function Dialog({ label, onClose, over = 'window', focusSelf = false, backdropTestId, blur = 4, width, style, children, ...data }: DialogProps & Record<`data-${string}`, string>): React.ReactElement {
  const ref = useDialogFocus<HTMLDivElement>(onClose, focusSelf);
  return (
    <div
      data-testid={backdropTestId}
      className="match-dialog"
      style={{ position: over === 'window' ? 'fixed' : undefined, backdropFilter: `blur(${blur}px)` }}
      onClick={onClose}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        {...data}
        style={{
          width: `min(${width}, calc(100vw - 32px))`, maxHeight: 'calc(100vh - 32px)', overflowY: 'auto', outline: 'none',
          backgroundColor: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 28,
          display: 'flex', flexDirection: 'column', gap: 16, ...style,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
