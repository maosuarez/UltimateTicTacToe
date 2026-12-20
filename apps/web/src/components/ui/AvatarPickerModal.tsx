'use client';

import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PLAYER_AVATAR_IDS, presetAvatarUrl, parsePresetAvatarId, isHttpUrl } from '@ultimate-tricki/ui/avatars';
import { Dialog } from './Dialog';
import { AvatarPresetButton } from './AvatarPresetButton';
import Icon from './Icon';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';

interface AvatarPickerModalProps {
  isOpen: boolean;
  avatarUrl: string | null;
  displayName: string;
  onClose: () => void;
  /** On rejection, the mapped error is shown inline. */
  onSave: (avatarUrl: string | null) => Promise<void>;
}

export function AvatarPickerModal({ isOpen, avatarUrl, displayName, onClose, onSave }: AvatarPickerModalProps): React.ReactElement | null {
  const { t } = useTranslation();
  const [urlDraft, setUrlDraft] = useState('');
  const [urlInvalid, setUrlInvalid] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<ErrorKey | null>(null);

  if (!isOpen) return null;

  const selectedPreset = parsePresetAvatarId(avatarUrl);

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

  function handleApplyUrl(): void {
    const trimmed = urlDraft.trim();
    if (!isHttpUrl(trimmed)) {
      setUrlInvalid(true);
      return;
    }
    setUrlInvalid(false);
    void commit(trimmed, 'url');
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
            displayName={displayName}
            active={selectedPreset === id}
            busy={busyKey !== null}
            onSelect={(pid) => void commit(presetAvatarUrl(pid), pid)}
          />
        ))}
      </div>

      <div>
        <div className="t-tag" style={{ marginBottom: 6 }}>{t('profile.avatarPicker.customUrlLabel')}</div>
        <div className="row" style={{ gap: 6 }}>
          <input
            className="input"
            style={{ flex: 1 }}
            placeholder={t('profile.avatarPicker.customUrlPlaceholder')}
            value={urlDraft}
            disabled={busyKey !== null}
            onChange={(e) => { setUrlDraft(e.target.value); setUrlInvalid(false); }}
            aria-label={t('profile.avatarPicker.customUrlLabel')}
          />
          <button className="btn sm primary" disabled={busyKey !== null || !urlDraft.trim()} onClick={handleApplyUrl}>
            {busyKey === 'url' ? t('common.loading') : t('profile.avatarPicker.apply')}
          </button>
        </div>
        {urlInvalid && <div style={{ fontSize: 11, color: 'var(--danger-text)', marginTop: 6 }}>{t('profile.avatarPicker.customUrlInvalid')}</div>}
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
