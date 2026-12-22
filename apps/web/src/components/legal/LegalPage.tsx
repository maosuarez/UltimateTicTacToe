'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';

interface LegalPageProps {
  title: string;
  children: React.ReactNode;
}

/** Readable document page, open to anyone with the link. */
export function LegalPage({ title, children }: LegalPageProps): React.ReactElement {
  const { t } = useTranslation();
  return (
    <main style={{ width: 'min(720px, 100%)', padding: '40px 20px', boxSizing: 'border-box', alignSelf: 'start', lineHeight: 1.6 }}>
      <Link href="/" className="link-btn">Ultimate Tic Tac Toe</Link>
      <h1 className="t-h1" style={{ margin: '16px 0' }}>{title}</h1>
      {children}
      <p className="t-cap" style={{ marginTop: 32 }}>
        {t('legal.contact')} <a className="link-btn" href={`mailto:${t('legal.email')}`}>{t('legal.email')}</a>
      </p>
    </main>
  );
}
