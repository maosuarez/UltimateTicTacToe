import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PLAYER_AVATAR_IDS, accountAvatarUrl, presetAvatarUrl, parsePresetAvatarId } from '@ultimate-tricki/ui/avatars';
import { DialogFrame } from './Dialog';
import { AvatarPresetButton } from './AvatarPresetButton';
import Icon from './Icon';
import { errorKeyOf } from '@/utils/errorMessage';

interface AvatarPickerModalProps {
  isOpen: boolean;
  userId: string;
  avatarUrl: string | null;
  onClose: () => void;
  /** Rejects with an Error whose message (or an errors.* key) is shown inline. */
  onSave: (avatarUrl: string | null) => Promise<void>;
}

export function AvatarPickerModal({ isOpen, ...props }: AvatarPickerModalProps): React.ReactElement | null {
  return isOpen ? <AvatarPicker {...props} /> : null;
}

function AvatarPicker({ userId, avatarUrl, onClose, onSave }: Omit<AvatarPickerModalProps, 'isOpen'>): React.ReactElement {
  const { t } = useTranslation();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const selectedPreset = parsePresetAvatarId(accountAvatarUrl(avatarUrl, userId));

  async function commit(nextUrl: string | null, key: string): Promise<void> {
    setBusyKey(key);
    setSaveError(null);
    try {
      await onSave(nextUrl);
      onClose();
    } catch (err) {
      setSaveError(t(errorKeyOf(err)));
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div
      style={{ position: 'fixed', inset: 0, zIndex: 60, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--overlay)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <DialogFrame
        label={t('profile.avatarPicker.title')}
        onClose={onClose}
        style={{ width: 'min(92vw, 440px)', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}
      >
        <div className="row">
          <div>
            <h2 style={{ margin: 0, fontWeight: 700, fontSize: 16 }}>{t('profile.avatarPicker.title')}</h2>
            <div className="t-cap" style={{ marginTop: 2 }}>{t('profile.avatarPicker.subtitle')}</div>
          </div>
          <div className="spacer" />
          <button className="btn ghost sm" aria-label={t('common.close')} onClick={onClose}>
            <Icon name="x" size={14} />
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 10, justifyItems: 'center' }}>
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

        {saveError && <div role="alert" style={{ fontSize: 12, color: 'var(--danger-text)' }}>{saveError}</div>}
      </DialogFrame>
    </div>
  );
}
