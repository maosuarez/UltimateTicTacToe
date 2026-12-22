'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { LegalPage } from '@/components/legal/LegalPage';

const SECTIONS = ['who', 'account', 'play', 'device', 'providers', 'public', 'retention', 'rights', 'children', 'changes'] as const;

export default function PrivacyPage(): React.ReactElement {
  const { t } = useTranslation();
  return (
    <LegalPage title={t('pageTitle.privacy')}>
      <p className="t-cap">{t('privacy.updated')}</p>
      <p>{t('privacy.intro')}</p>
      {SECTIONS.map((id) => (
        <section key={id}>
          <h2 className="t-h3" style={{ marginTop: 24 }}>{t(`privacy.${id}.title`)}</h2>
          <p style={{ whiteSpace: 'pre-line' }}>{t(`privacy.${id}.body`)}</p>
        </section>
      ))}
      <p><Link href="/delete-account" className="link-btn">{t('pageTitle.deleteAccount')}</Link></p>
    </LegalPage>
  );
}
