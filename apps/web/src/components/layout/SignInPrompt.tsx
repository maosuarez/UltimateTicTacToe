'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';

/** What a screen of the account shows to somebody without one. */
export function SignInPrompt({ title, body }: { title: string; body: string }): React.ReactElement {
  const { t } = useTranslation();
  return (
    <main className="page-center">
      <h1 className="t-h1">{title}</h1>
      <p className="t-body" style={{ color: 'var(--text-2)' }}>{body}</p>
      <Link href="/account" className="btn primary">{t('auth.signIn')}</Link>
    </main>
  );
}
