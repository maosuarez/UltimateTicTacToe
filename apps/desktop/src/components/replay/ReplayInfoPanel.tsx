import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { MoveHistory } from '@ultimate-tricki/types';
import type { RemoteMatch } from '@/types/match.types';
import type { ReplayRequest } from '@/types/replay.types';
import { Icon } from '../ui';
import { ReplaySummary } from './ReplaySummary';
import { useFormat } from '@/hooks/useFormat';
import { usePlayerName } from '@/hooks/usePlayerName';
import { moveLabel } from '@ultimate-tricki/game-core';

interface ReplayInfoPanelProps {
  match: RemoteMatch;
  replay: ReplayRequest;
  currentMove: MoveHistory | null;
  totalMoves: number;
  onBack: () => void;
}

const ROW_STYLE = { marginBottom: 8, gap: 8, fontSize: 12 } as const;

/** Who played, how it ended and the move on the board. */
export const ReplayInfoPanel: FC<ReplayInfoPanelProps> = ({ match, replay, currentMove, totalMoves, onBack }) => {
  const { t } = useTranslation();
  const format = useFormat();
  const playerName = usePlayerName();
  const nameX = playerName(match.playerXName);
  const nameO = playerName(match.playerOName);

  return (
    <>
      <div className="card" style={{ padding: 14 }}>
        <div className="row" style={{ marginBottom: 8 }}>
          <button className="btn sm ghost" aria-label={t('common.back')} onClick={onBack}>
            <Icon name="arrow-l" size={13} />
          </button>
          <span className="chip blue">{t('replay.badge')}</span>
        </div>
        <h1 className="t-h3">{t('game.versus', { x: nameX, o: nameO })}</h1>
        <div className="t-cap" style={{ marginTop: 2 }}>
          {t(`history.modes.${match.mode}`)} · {format.date(match.endedAt)} · {format.duration(match.durationSeconds)}
        </div>
        <ReplaySummary match={match} terminationReason={replay.terminationReason} timeControl={replay.timeControl} totalMoves={totalMoves} />
      </div>

      <div className="card" style={{ padding: 14 }}>
        <div className="t-tag" style={{ marginBottom: 10 }}>{t('replay.currentMove')}</div>
        {currentMove ? (
          <>
            <div className="row" style={ROW_STYLE}>
              <span className="muted">{t('replay.turn')}</span>
              <div className="spacer" />
              <b>{currentMove.n}</b>
            </div>
            <div className="row" style={ROW_STYLE}>
              <span className="muted">{t('replay.player')}</span>
              <div className="spacer" />
              <span className="chip" style={{ background: currentMove.by === 'X' ? 'var(--blue-fill)' : 'var(--red-fill)', color: '#fff' }}>
                {currentMove.by === 'X' ? nameX : nameO}
              </span>
            </div>
            <div className="row" style={{ gap: 8, fontSize: 12 }}>
              <span className="muted">{t('replay.position')}</span>
              <div className="spacer" />
              <code style={{ background: 'var(--surface)', borderRadius: 4, padding: '2px 6px', fontFamily: 'var(--font-mono)', fontSize: 11 }}>
                {moveLabel(currentMove)}
              </code>
            </div>
          </>
        ) : (
          <div className="t-cap" style={{ color: 'var(--text-3)' }}>{t('replay.initial')}</div>
        )}
      </div>
    </>
  );
};
