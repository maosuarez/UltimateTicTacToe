import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { MoveHistory } from '@ultimate-tricki/types';

interface MovePair {
  X: MoveHistory | null;
  O: MoveHistory | null;
}

function pairMoves(history: MoveHistory[]): MovePair[] {
  const pairs: MovePair[] = [];
  for (const move of history) {
    const last = pairs[pairs.length - 1];
    if (move.by === 'O' && last && last.O === null) last.O = move;
    else pairs.push(move.by === 'X' ? { X: move, O: null } : { X: null, O: move });
  }
  return pairs;
}

function moveStr(m: MoveHistory): string {
  const sbLabels = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
  return `${sbLabels[m.sb]}${m.cell + 1}`;
}

/** Every move of the match, kept scrolled to the latest one. */
export function MoveList({ history }: { history: MoveHistory[] }): React.ReactElement {
  const { t } = useTranslation();
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [history.length]);

  return (
    <>
      <div className="row" style={{ padding: '10px 14px 8px', borderBottom: '1px solid var(--border)' }}>
        <div className="t-tag">{t('play.movesTitle', { count: history.length })}</div>
      </div>
      <div ref={listRef} data-testid="move-list" style={{ flex: 1, overflow: 'auto', padding: '10px 14px', display: 'grid', gridTemplateColumns: 'auto 1fr 1fr', rowGap: 3, fontSize: 12, fontFamily: 'var(--font-mono)', alignContent: 'start' }}>
        {pairMoves(history).map((pair, i) => (
          <div key={i} style={{ display: 'contents' }}>
            <div style={{ color: 'var(--text-3)', padding: '2px 8px 2px 0' }}>{i + 1}.</div>
            <div style={{ color: 'var(--blue-text)', padding: '2px 8px' }}>{pair.X ? moveStr(pair.X) : '—'}</div>
            <div style={{ color: 'var(--red-text)', padding: '2px 8px' }}>{pair.O ? moveStr(pair.O) : '—'}</div>
          </div>
        ))}
      </div>
    </>
  );
}
