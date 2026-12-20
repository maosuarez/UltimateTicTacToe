import { useTranslation } from 'react-i18next';
import { RatedChip } from '@/components/game/RatedChip';
import { RatedMismatch } from '@/components/game/RatedMismatch';
import { useMatchPlayers } from '@/hooks/useMatchPlayers';
import { useGameStore } from '@/stores/gameStore';

/** Both players in one line, for the widths where the left panel is hidden. */
export function PlayerBar(): React.ReactElement {
  const { t } = useTranslation();
  const players = useMatchPlayers();
  const online = useGameStore((s) => s.mode === 'online');
  return (
    <div className="player-bar" data-testid="player-bar">
      {players.map((p) => (
        <div key={p.side} className="card" style={{ padding: '8px 10px', minWidth: 0, border: `1px solid ${p.active ? p.color : 'var(--border)'}` }}>
          <div className="row" style={{ gap: 6 }}>
            <b className="t-mono" style={{ color: p.textColor, fontSize: 13 }}>{p.side}</b>
            <span className="ellipsis" style={{ flex: 1, minWidth: 0, fontSize: 12, fontWeight: 600 }}>{p.name}</span>
            {p.isYou && <span className="chip" style={{ padding: '1px 6px', fontSize: 9 }}>{t('lobby.you')}</span>}
          </div>
          <div className="row" style={{ gap: 6 }}>
            <span className="t-mono" style={{ fontSize: 18, fontWeight: 700, color: p.active ? p.textColor : 'var(--text-2)' }}>{p.timeLabel}</span>
            <div className="spacer" />
            <span className="t-cap">{t('play.boards', { count: p.captures })}</span>
          </div>
        </div>
      ))}
      {online && (
        <div className="row wrap" style={{ gridColumn: '1 / -1', gap: 8 }}>
          <RatedChip />
          <RatedMismatch />
        </div>
      )}
    </div>
  );
}
