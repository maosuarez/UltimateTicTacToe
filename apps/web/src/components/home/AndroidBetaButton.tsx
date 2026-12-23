import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog } from '@/components/ui';
import { ANDROID_BETA_EMAIL, androidBetaMailto } from '@/utils/mobileApp';

/** Explains how to join the closed test on Google Play, while the app is not public. */
export function AndroidBetaButton(): React.ReactElement {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn primary" aria-haspopup="dialog" onClick={() => setOpen(true)}>{t('androidApp.join')}</button>
      {open && (
        <Dialog label={t('androidApp.betaTitle')} onClose={() => setOpen(false)} width="360px" style={{ padding: 24, gap: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 17, marginBottom: 8 }}>{t('androidApp.betaTitle')}</div>
          <p className="muted" style={{ fontSize: 14, margin: '0 0 14px' }}>{t('androidApp.betaBody')}</p>
          {/* Selectable, for visitors without a mail app. */}
          <div className="t-mono" style={{ fontSize: 13, overflowWrap: 'anywhere', userSelect: 'all', marginBottom: 18 }}>{ANDROID_BETA_EMAIL}</div>
          <div className="row" style={{ gap: 10 }}>
            <button type="button" className="btn ghost" style={{ flex: 1 }} onClick={() => setOpen(false)}>{t('common.close')}</button>
            <a className="btn primary" style={{ flex: 1 }} href={androidBetaMailto(t('androidApp.mailSubject'), t('androidApp.mailBody'))}>{t('androidApp.sendEmail')}</a>
          </div>
        </Dialog>
      )}
    </>
  );
}
