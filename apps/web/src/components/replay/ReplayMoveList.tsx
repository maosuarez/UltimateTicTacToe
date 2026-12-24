'use client';

import React from 'react';
import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { MoveHistory } from '@ultimate-tricki/types';
import { ReplayMoveButton } from './ReplayMoveButton';
import { buildMovePairs, moveLabel } from '@ultimate-tricki/game-core';

interface ReplayMoveListProps {
  moves: MoveHistory[];
  currentMoveIndex: number;
  onSelect: (index: number) => void;
}

/** Every move of the replay, two columns per round; the current one stays in view. */
export const ReplayMoveList: FC<ReplayMoveListProps> = ({ moves, currentMoveIndex, onSelect }) => {
  const { t } = useTranslation();
  const activeMoveRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    activeMoveRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [currentMoveIndex]);

  return (
    <div className="card game-panel-right" style={{ padding: 14, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <div className="t-tag" style={{ marginBottom: 10 }}>{t('play.tabMoves')}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr 1fr', alignItems: 'center', rowGap: 3, fontSize: 12, fontFamily: 'var(--font-mono)', overflow: 'auto', minHeight: 0 }}>
        {buildMovePairs(moves).map((pair, pairIdx) => {
          const xMoveIdx = pair.xMove ? moves.indexOf(pair.xMove) : -1;
          const oMoveIdx = pair.oMove ? moves.indexOf(pair.oMove) : -1;
          const xActive = xMoveIdx === currentMoveIndex;
          const oActive = oMoveIdx === currentMoveIndex;
          return (
            <React.Fragment key={pairIdx}>
              <div style={{ color: 'var(--text-3)', padding: '4px 8px 4px 0' }}>{pair.n}.</div>
              {pair.xMove ? (
                <ReplayMoveButton buttonRef={xActive ? activeMoveRef : undefined} label={moveLabel(pair.xMove)} color="var(--blue-text)" active={xActive} onSelect={() => onSelect(xMoveIdx)} />
              ) : <div style={{ padding: '4px 8px' }}>—</div>}
              {pair.oMove ? (
                <ReplayMoveButton buttonRef={oActive ? activeMoveRef : undefined} label={moveLabel(pair.oMove)} color="var(--red-text)" active={oActive} onSelect={() => onSelect(oMoveIdx)} />
              ) : <div style={{ padding: '4px 8px' }}>—</div>}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};
