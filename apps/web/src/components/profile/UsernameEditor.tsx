'use client';

// Ported from apps/desktop/src/components/settings/UsernameEditor.tsx.
// Presentational: validation, uniqueness, and persistence live behind `onSave`,
// which rejects with an error that is shown inline, mapped to a translated message.

import React from 'react';
import { useTranslation } from 'react-i18next';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';

interface UsernameEditorProps {
  username: string;
  onSave: (username: string) => Promise<void>;
}

export function UsernameEditor({ username, onSave }: UsernameEditorProps): React.ReactElement {
  const { t } = useTranslation();
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(username);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<ErrorKey | null>(null);

  const startEdit = (): void => {
    setDraft(username);
    setError(null);
    setEditing(true);
  };

  const save = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSave(draft);
      setEditing(false);
    } catch (err) {
      setError(errorKeyOf(err));
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <div className="row" style={{ gap: 10 }}>
        <span className="t-mono">@{username}</span>
        <button className="btn sm" onClick={startEdit}>{t('common.edit')}</button>
      </div>
    );
  }

  return (
    <form onSubmit={(e) => void save(e)} style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, maxWidth: '100%' }}>
      <div className="row wrap" style={{ gap: 6, justifyContent: 'flex-end' }}>
        <input
          className="input"
          style={{ width: 180, maxWidth: '100%' }}
          value={draft}
          autoFocus
          disabled={saving}
          onChange={(e) => setDraft(e.target.value)}
          aria-label={t('auth.username')}
        />
        <button type="submit" className="btn sm primary" disabled={saving}>
          {saving ? t('common.saving') : t('common.save')}
        </button>
        <button type="button" className="btn sm" disabled={saving} onClick={() => setEditing(false)}>
          {t('common.cancel')}
        </button>
      </div>
      {error && <span style={{ fontSize: 11, color: 'var(--danger-text)', maxWidth: '100%', textAlign: 'right' }}>{t(error)}</span>}
    </form>
  );
}
