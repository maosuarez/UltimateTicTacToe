'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/ui';

export default function NotFound(): React.ReactElement {
  const { t } = useTranslation();
  return (
    <main className="page-center" style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: 14 }}>
      <div className="t-mono" style={{ fontSize: 56, fontWeight: 700, color: 'var(--text-3)' }}>404</div>
      <h1 className="t-h1">{t('pageTitle.notFound')}</h1>
      <p className="t-body" style={{ color: 'var(--text-2)', maxWidth: 380 }}>{t('pageTitle.notFoundBody')}</p>
      <Link href="/" className="btn primary"><Icon name="home" size={14} /> {t('nav.home')}</Link>
    </main>
  );
}
