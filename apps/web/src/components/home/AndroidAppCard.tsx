import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/ui';
import { useDismissed } from '@/hooks/useDismissed';
import { AndroidBetaButton } from './AndroidBetaButton';

export const ANDROID_CARD_DISMISSED_KEY = 'tricki_android_card_dismissed';

/** One line that invites Android visitors to test the app. */
export function AndroidAppCard(): React.ReactElement | null {
  const { t } = useTranslation();
  const [dismissed, dismiss] = useDismissed(ANDROID_CARD_DISMISSED_KEY);
  if (dismissed !== false) return null;
  return (
    <section className="app-card" aria-label={t('androidApp.label')}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 700 }}>{t('androidApp.title')}</div>
        <div className="t-cap">{t('androidApp.body')}</div>
      </div>
      <AndroidBetaButton />
      <button type="button" className="btn icon ghost" aria-label={t('androidApp.dismiss')} onClick={dismiss}>
        <Icon name="x" size={14} />
      </button>
    </section>
  );
}
