import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PLAYER_AVATAR_IDS, presetAvatarUrl, parsePresetAvatarId, isHttpUrl } from '@ultimate-tricki/ui/avatars';
import { AvatarPresetButton } from './AvatarPresetButton';
import Icon from './Icon';
import { isErrorKey } from '@/utils/errorMessage';

interface AvatarPickerModalProps {
  isOpen: boolean;
  avatarUrl: string | null;
  displayName: string;
  onClose: () => void;
  /** Rejects with an Error whose message (or an errors.* key) is shown inline. */
  onSave: (avatarUrl: string | null) => Promise<void>;
}

export function AvatarPickerModal({ isOpen, avatarUrl, displayName, onClose, onSave }: AvatarPickerModalProps): React.ReactElement | null {
  const { t } = useTranslation();
  const [urlDraft, setUrlDraft] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    if (isOpen) window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const selectedPreset = parsePresetAvatarId(avatarUrl);

  async function commit(nextUrl: string | null, key: string): Promise<void> {
    setBusyKey(key);
    setSaveError(null);
    try {
      await onSave(nextUrl);
      onClose();
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      setSaveError(isErrorKey(message) ? t(message) : message || t('errors.generic'));
    } finally {
      setBusyKey(null);
    }
  }

  function handleApplyUrl(): void {
    const trimmed = urlDraft.trim();
    if (!isHttpUrl(trimmed)) {
      setUrlError(t('profile.avatarPicker.customUrlInvalid'));
      return;
    }
    setUrlError(null);
    void commit(trimmed, 'url');
  }

  return (
    <div
      style={{ position: 'fixed', inset: 0, zIndex: 60, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--overlay)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('profile.avatarPicker.title')}
        style={{ width: 'min(92vw, 440px)', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}
        onClick={(e) => e.stopPropagation()}
      >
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

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 10, justifyItems: 'center' }}>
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
              onChange={(e) => { setUrlDraft(e.target.value); setUrlError(null); }}
              aria-label={t('profile.avatarPicker.customUrlLabel')}
            />
            <button className="btn sm primary" disabled={busyKey !== null || !urlDraft.trim()} onClick={handleApplyUrl}>
              {busyKey === 'url' ? t('common.loading') : t('profile.avatarPicker.apply')}
            </button>
          </div>
          {urlError && <div style={{ fontSize: 11, color: 'var(--danger-text)', marginTop: 6 }}>{urlError}</div>}
        </div>

        {avatarUrl && (
          <button className="btn ghost sm" disabled={busyKey !== null} onClick={() => void commit(null, 'remove')} style={{ alignSelf: 'flex-start' }}>
            {busyKey === 'remove' ? t('common.loading') : t('profile.avatarPicker.remove')}
          </button>
        )}

        {saveError && <div style={{ fontSize: 12, color: 'var(--danger-text)' }}>{saveError}</div>}
      </div>
    </div>
  );
}
