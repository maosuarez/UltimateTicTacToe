'use client';

import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/ui';

interface ReplayStatusProps {
  message: string;
  isError?: boolean;
}

/** What the replay page shows instead of the board, always with a way back. */
export function ReplayStatus({ message, isError = false }: ReplayStatusProps): React.ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <div className="fade-in page-pad" style={{ minHeight: '60vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
      <h1 className="sr-only">{t('replays.heading')}</h1>
      <div className="t-cap" role={isError ? 'alert' : 'status'} style={{ textAlign: 'center', color: isError ? 'var(--danger-text)' : undefined }}>{message}</div>
      <button className="btn ghost sm" onClick={() => router.push('/replays')}>
        <Icon name="arrow-l" size={13} /> {t('replays.back')}
      </button>
    </div>
  );
}
