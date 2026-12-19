'use client';

import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

interface ExpiredLinkFormProps {
  title: string;
  submitLabel: string;
  /** Sends the email. Rejects only when the server could not be reached. */
  onRequest: (email: string) => Promise<void>;
}

/** Expired-link message with a form to request a new email. Never says whether the address is registered. */
export function ExpiredLinkForm({ title, submitLabel, onRequest }: ExpiredLinkFormProps): React.ReactElement {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');

  const handleSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setState('sending');
    try {
      await onRequest(email.trim());
      setState('sent');
    } catch {
      setState('failed');
    }
  };

  return (
    <>
      <div role="alert" style={{ fontWeight: 700, fontSize: 16, marginBottom: 10, textAlign: 'center' }}>{title}</div>
      {state === 'sent' ? (
        <div role="status" className="muted" style={{ fontSize: 13, marginBottom: 16, textAlign: 'center' }}>{t('auth.links.sent')}</div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} style={{ marginBottom: 10, textAlign: 'left' }}>
          <label className="t-cap" htmlFor="expired-link-email" style={{ marginBottom: 4, display: 'block' }}>{t('auth.email')}</label>
          <input
            id="expired-link-email"
            className="input"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={{ marginBottom: 12 }}
          />
          {state === 'failed' && <div role="alert" style={{ color: 'var(--danger-text)', fontSize: 12, marginBottom: 10 }}>{t('auth.links.failed')}</div>}
          <button type="submit" className="btn primary lg" style={{ width: '100%' }} disabled={state === 'sending'}>
            {state === 'sending' ? t('auth.links.sending') : submitLabel}
          </button>
        </form>
      )}
      <a href="/" className="btn ghost lg" style={{ width: '100%', display: 'block', textAlign: 'center' }}>
        {t('auth.oauth.backToLogin')}
      </a>
    </>
  );
}
