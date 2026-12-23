'use client';

import React from 'react';
import { useTranslation } from 'react-i18next';
import { presetAvatarUrl, type PlayerAvatarId } from '@ultimate-tricki/ui/avatars';
import Avatar from './Avatar';

interface AvatarPresetButtonProps {
  id: PlayerAvatarId;
  active: boolean;
  busy: boolean;
  onSelect: (id: PlayerAvatarId) => void;
}

/** A single selectable preset in `AvatarPickerModal`'s grid — reuses the same
 * dual-ring `box-shadow` selection indicator as the Settings color swatches. */
export function AvatarPresetButton({ id, active, busy, onSelect }: AvatarPresetButtonProps): React.ReactElement {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={() => onSelect(id)}
      disabled={busy}
      aria-label={t(`profile.avatarPicker.names.${id}`)}
      title={t(`profile.avatarPicker.names.${id}`)}
      aria-pressed={active}
      style={{
        padding: 0,
        border: 'none',
        background: 'none',
        borderRadius: 15,
        cursor: busy ? 'default' : 'pointer',
        opacity: busy && !active ? 0.5 : 1,
        boxShadow: active ? '0 0 0 2px var(--bg), 0 0 0 4px var(--text)' : 'none',
      }}
    >
      <Avatar size={52} avatarUrl={presetAvatarUrl(id)} />
    </button>
  );
}
