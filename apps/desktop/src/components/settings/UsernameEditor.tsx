// UsernameEditor.tsx — Inline view/edit control for the account username.
// Presentational: validation, uniqueness, and persistence live behind `onSave`,
// which rejects with an Error whose message is shown inline.

import React from 'react';
import { useTranslation } from 'react-i18next';
import { isErrorKey } from '@/utils/errorMessage';

interface UsernameEditorProps {
  username: string;
  onSave: (username: string) => Promise<void>;
}

export function UsernameEditor({ username, onSave }: UsernameEditorProps): React.ReactElement {
  const { t } = useTranslation();
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(username);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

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
      const message = err instanceof Error ? err.message : '';
      // Validated messages (taken, too short) are shown as they are; failures arrive as a key.
      setError(isErrorKey(message) ? t(message) : message || t('errors.generic'));
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <div className="row" style={{ gap: 10 }}>
        <span className="t-mono">@{username}</span>
        <button className="btn sm" onClick={startEdit}>Edit</button>
      </div>
    );
  }

  return (
    <form onSubmit={(e) => void save(e)} style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
      <div className="row" style={{ gap: 6 }}>
        <input
          className="input"
          style={{ width: 180 }}
          value={draft}
          autoFocus
          disabled={saving}
          onChange={(e) => setDraft(e.target.value)}
          aria-label="Username"
        />
        <button type="submit" className="btn sm primary" disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
        <button type="button" className="btn sm" disabled={saving} onClick={() => setEditing(false)}>
          Cancel
        </button>
      </div>
      {error && <span style={{ fontSize: 11, color: 'var(--danger-text)', maxWidth: 320, textAlign: 'right' }}>{error}</span>}
    </form>
  );
}
