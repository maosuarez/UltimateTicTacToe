'use client';

import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PLAYER_AVATAR_IDS, accountAvatarUrl, presetAvatarUrl, parsePresetAvatarId } from '@ultimate-tricki/ui/avatars';
import { Dialog } from './Dialog';
import { AvatarPresetButton } from './AvatarPresetButton';
import Icon from './Icon';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';

interface AvatarPickerModalProps {
  isOpen: boolean;
  userId: string;
  avatarUrl: string | null;
  onClose: () => void;
  /** On rejection, the mapped error is shown inline. */
  onSave: (avatarUrl: string | null) => Promise<void>;
}

export function AvatarPickerModal({ isOpen, userId, avatarUrl, onClose, onSave }: AvatarPickerModalProps): React.ReactElement | null {
  const { t } = useTranslation();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<ErrorKey | null>(null);

  if (!isOpen) return null;

  const selectedPreset = parsePresetAvatarId(accountAvatarUrl(avatarUrl, userId));

  async function commit(nextUrl: string | null, key: string): Promise<void> {
    setBusyKey(key);
    setSaveError(null);
    try {
      await onSave(nextUrl);
      onClose();
    } catch (err) {
      setSaveError(errorKeyOf(err));
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <Dialog label={t('profile.avatarPicker.title')} onClose={onClose} width="440px" style={{ padding: 24 }}>
      <div className="row">
        <div>
          <div style={{ fontWeight: 700, fontSize: 16 }}>{t('profile.avatarPicker.title')}</div>
          <div className="t-cap" style={{ marginTop: 2 }}>{t('profile.avatarPicker.subtitle')}</div>
        </div>
        <div className="spacer" />
        <button className="btn ghost sm" aria-label={t('common.close')} onClick={onClose}>
          <Icon name="x" size={14} />
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(52px, 1fr))', gap: 10, justifyItems: 'center' }}>
        {PLAYER_AVATAR_IDS.map((id) => (
          <AvatarPresetButton
            key={id}
            id={id}
            active={selectedPreset === id}
            busy={busyKey !== null}
            onSelect={(pid) => void commit(presetAvatarUrl(pid), pid)}
          />
        ))}
      </div>

      {avatarUrl && (
        <button className="btn ghost sm" disabled={busyKey !== null} onClick={() => void commit(null, 'remove')} style={{ alignSelf: 'flex-start' }}>
          {busyKey === 'remove' ? t('common.loading') : t('profile.avatarPicker.remove')}
        </button>
      )}

      {saveError && <div style={{ fontSize: 12, color: 'var(--danger-text)' }}>{t(saveError)}</div>}
    </Dialog>
  );
}
