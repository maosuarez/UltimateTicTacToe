import type { CSSProperties, ReactNode } from 'react';
import { useDialogFocus } from '@/hooks/useDialogFocus';

type DataAttributes = Partial<Record<`data-${string}`, string>>;

interface DialogFrameProps extends DataAttributes {
  /** Accessible name; `labelledBy` (id of a visible title) is used instead when given. */
  label?: string;
  labelledBy?: string;
  describedBy?: string;
  /** Left out for a dialog that cannot be dismissed. */
  onClose?: () => void;
  /** Focus the dialog itself instead of its first control, so that a repeated key press does not confirm it. */
  focusSelf?: boolean;
  alert?: boolean;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

/**
 * The box of a modal dialog, for dialogs that draw their own backdrop: keeps
 * the focus inside, closes on Escape and gives the focus back to the opener.
 */
export function DialogFrame({ label, labelledBy, describedBy, onClose, focusSelf = false, alert = false, className, style, children, ...data }: DialogFrameProps): React.ReactElement {
  const ref = useDialogFocus<HTMLDivElement>(onClose, focusSelf);
  return (
    <div
      ref={ref}
      role={alert ? 'alertdialog' : 'dialog'}
      aria-modal="true"
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      tabIndex={-1}
      className={className}
      {...data}
      style={{ outline: 'none', ...style }}
      onClick={(e) => e.stopPropagation()}
    >
      {children}
    </div>
  );
}

interface DialogProps extends DialogFrameProps {
  /** `main` covers the screen only, `window` covers everything. */
  over?: 'window' | 'main';
  zIndex?: number;
  backdropTestId?: string;
  backdrop?: string;
  width: string;
}

/** Modal dialog with its backdrop; a click outside closes it when it can be dismissed. */
export function Dialog({ over = 'main', zIndex = 50, backdropTestId, backdrop = 'rgba(0,0,0,0.6)', width, style, onClose, children, ...frame }: DialogProps): React.ReactElement {
  return (
    <div
      data-testid={backdropTestId}
      style={{ position: over === 'window' ? 'fixed' : 'absolute', inset: 0, zIndex, display: 'flex', alignItems: 'center', justifyContent: 'center', background: backdrop, backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <DialogFrame
        {...frame}
        onClose={onClose}
        style={{
          width: `min(${width}, calc(100vw - 32px))`, maxHeight: 'calc(100vh - 32px)', overflowY: 'auto',
          background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 28,
          display: 'flex', flexDirection: 'column', gap: 16, ...style,
        }}
      >
        {children}
      </DialogFrame>
    </div>
  );
}
