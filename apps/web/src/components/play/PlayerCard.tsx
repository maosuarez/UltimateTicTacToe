import { useTranslation } from 'react-i18next';
import { AccountAvatar } from '@/components/ui';

interface PlayerCardProps {
  name: string;
  userId: string | null;
  color: string;
  textColor: string;
  side: 'X' | 'O';
  timeLabel: string;
  active: boolean;
  captures: number;
  isYou?: boolean;
}

export function PlayerCard({ name, userId, color, textColor, side, timeLabel, active, captures, isYou }: PlayerCardProps): React.ReactElement {
  const { t } = useTranslation();
  return (
    <div className="card" style={{
      padding: 12,
      border: active ? `1px solid ${color}` : '1px solid var(--border)',
      position: 'relative',
    }}>
      <div className="row" style={{ gap: 10 }}>
        <AccountAvatar name={name} userId={userId} size={40}
          gradient={side === 'X'
            ? 'linear-gradient(140deg,var(--blue),color-mix(in srgb, var(--blue) 75%, black))'
            : 'linear-gradient(140deg,var(--red),color-mix(in srgb, var(--red) 75%, black))'} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className="ellipsis" style={{ fontWeight: 700, fontSize: 13 }}>{name}</span>
            {isYou && <span className="chip" style={{ padding: '1px 6px', fontSize: 9 }}>{t('lobby.you')}</span>}
          </div>
          <div className="t-cap t-mono">{t('play.side', { side })}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="t-mono" style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-.01em', color: active ? textColor : 'var(--text-2)' }}>
            {timeLabel}
          </div>
          <div className="t-cap" style={{ textAlign: 'right' }}>{t('play.boards', { count: captures })}</div>
        </div>
      </div>
      {active && (
        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 3, background: color, borderRadius: '3px 0 0 3px' }} />
      )}
    </div>
  );
}
