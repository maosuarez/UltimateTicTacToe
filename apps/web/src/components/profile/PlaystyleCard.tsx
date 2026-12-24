'use client';

import { useTranslation } from 'react-i18next';
import { Icon, LoadFailed, Mark } from '@/components/ui';
import { useFormat } from '@/hooks/useFormat';
import type { ErrorKey } from '@/utils/errorMessage';
import { PLAYSTYLE_MIN_MATCHES, type Playstyle, type PlaystyleKind } from '@/utils/playstyle';

const ICON: Record<PlaystyleKind, string> = { sprinter: 'bolt', strategist: 'shield', balanced: 'swords' };

interface PlaystyleCardProps {
  style: Playstyle | null;
  /** Average time per move from the account's stats; 0 or null when unknown. */
  moveTimeMs: number | null;
  loading: boolean;
  error: ErrorKey | null;
  onRetry: () => void;
  blueColor: string;
  redColor: string;
}

/** What the player's matches say about how they play. */
export function PlaystyleCard({ style, moveTimeMs, loading, error, onRetry, blueColor, redColor }: PlaystyleCardProps): React.ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  const body = (): React.ReactElement => {
    if (error) return <LoadFailed error={error} onRetry={onRetry} compact />;
    if (loading) return <p className="t-cap" role="status">{t('common.loading')}</p>;
    if (!style) return <p className="t-cap">{t('profile.style.few', { count: PLAYSTYLE_MIN_MATCHES })}</p>;
    const sides = [{ side: 'X', record: style.asX, color: blueColor }, { side: 'O', record: style.asO, color: redColor }] as const;
    const facts = [
      { key: 'length', value: format.number(style.averageMoves), label: t('profile.style.averageMoves') },
      { key: 'fastest', value: style.fastestWin === null ? '—' : format.number(style.fastestWin), label: t('profile.style.fastestWin') },
      ...(moveTimeMs ? [{ key: 'time', value: format.millis(moveTimeMs), label: t('profile.style.moveTime') }] : []),
    ];
    return (
      <>
        <div className="style-kind">
          <span className="style-icon"><Icon name={ICON[style.kind]} size={20} /></span>
          <div><b>{t(`profile.style.${style.kind}`)}</b><p className="t-cap">{t(`profile.style.${style.kind}Body`)}</p></div>
        </div>
        {sides.map(({ side, record, color }) => {
          const share = record.played > 0 ? record.won / record.played : 0;
          return (
            <div key={side} className="style-side">
              <Mark player={side} size={20} blue={color} red={color} />
              <div>
                <div className="style-line"><span>{t('profile.style.as', { side })}</span><b className="t-mono">{record.played > 0 ? format.percent(share) : '—'}</b></div>
                <div className="style-bar"><span style={{ width: `${share * 100}%`, background: color }} /></div>
                <span className="t-cap">{t('profile.style.record', { won: record.won, count: record.played })}</span>
              </div>
            </div>
          );
        })}
        <dl className="style-facts">{facts.map((f) => <div key={f.key}><dt className="t-cap">{f.label}</dt><dd className="t-mono">{f.value}</dd></div>)}</dl>
        <p className="t-cap">{t('profile.style.source', { count: style.matches })}</p>
      </>
    );
  };
  return <section className="card profile-card"><h2 className="t-h3">{t('profile.playstyle')}</h2>{body()}</section>;
}
