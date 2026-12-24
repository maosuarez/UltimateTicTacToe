'use client';

import React from 'react';

interface ReplayMoveButtonProps {
  label: string;
  /** Text color of the player whose move it is. */
  color: string;
  active: boolean;
  onSelect: () => void;
  buttonRef?: React.Ref<HTMLButtonElement>;
}

/** A move of the replay list: jumps the replay to it. */
export function ReplayMoveButton({ label, color, active, onSelect, buttonRef }: ReplayMoveButtonProps): React.ReactElement {
  return (
    <button
      ref={buttonRef}
      type="button"
      className={`replay-move${active ? ' active' : ''}`}
      aria-current={active ? 'step' : undefined}
      style={{ color }}
      onClick={onSelect}
    >
      {label}
    </button>
  );
}
