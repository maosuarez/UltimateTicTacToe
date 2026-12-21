import React from 'react';
import { useTranslation } from 'react-i18next';
import { MetaBoard } from './MetaBoard';
import type { GameState } from '@ultimate-tricki/types';

interface CaptureRowProps {
  label: string;
  count: number;
  color: string;
}

function CaptureRow({ label, count, color }: CaptureRowProps): React.ReactElement {
  // Label and count share a line and the bar sits under them: the column is too
  // narrow for all three side by side once "Open" has to fit.
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div className="row" style={{ gap: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color }}>{label}</span>
        <div className="spacer" />
        <span className="t-mono" style={{ fontSize: 11, color: 'var(--text-2)' }}>{count}/9</span>
      </div>
      <div style={{ height: 6, background: 'var(--surface-2)', borderRadius: 3, overflow: 'hidden' }}>
        <div style={{ width: `${(count / 9) * 100}%`, height: '100%', background: color, borderRadius: 3 }}/>
      </div>
    </div>
  );
}

interface MatchOverviewProps {
  game: GameState;
  blueColor: string;
  redColor: string;
  finished?: boolean;
}

/** Mini board with how many sub-boards each side has taken. */
export function MatchOverview({ game, blueColor, redColor, finished }: MatchOverviewProps): React.ReactElement {
  const { t } = useTranslation();
  return (
    <div className="card" style={{ padding: 14 }}>
      <div className="t-tag" style={{ marginBottom: 10 }}>{t('play.overview')}</div>
      <div className="row" style={{ alignItems: 'flex-start', gap: 12 }}>
        <MetaBoard game={game} size={96} blueColor={blueColor} redColor={redColor} finished={finished} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1, minWidth: 0 }}>
          <CaptureRow label="X" count={game.sb.filter((s) => s.winner === 'X').length} color={blueColor} />
          <CaptureRow label="O" count={game.sb.filter((s) => s.winner === 'O').length} color={redColor} />
          <CaptureRow label={t('play.open')} count={game.sb.filter((s) => !s.winner).length} color="var(--text-3)" />
        </div>
      </div>
    </div>
  );
}
