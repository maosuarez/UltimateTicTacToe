'use client';

import React from 'react';
import { presetAvatarUrl, type PlayerAvatarId } from '@ultimate-tricki/ui/avatars';
import Avatar from './Avatar';

interface AvatarPresetButtonProps {
  id: PlayerAvatarId;
  displayName: string;
  active: boolean;
  busy: boolean;
  onSelect: (id: PlayerAvatarId) => void;
}

/** A single selectable preset in `AvatarPickerModal`'s grid — reuses the same
 * dual-ring `box-shadow` selection indicator as the Settings color swatches. */
export function AvatarPresetButton({ id, displayName, active, busy, onSelect }: AvatarPresetButtonProps): React.ReactElement {
  return (
    <button
      type="button"
      onClick={() => onSelect(id)}
      disabled={busy}
      aria-label={id}
      aria-pressed={active}
      style={{
        padding: 0,
        border: 'none',
        background: 'none',
        borderRadius: '50%',
        cursor: busy ? 'default' : 'pointer',
        opacity: busy && !active ? 0.5 : 1,
        boxShadow: active ? '0 0 0 2px var(--bg), 0 0 0 4px var(--text)' : 'none',
      }}
    >
      <Avatar name={displayName} size={44} avatarUrl={presetAvatarUrl(id)} />
    </button>
  );
}
