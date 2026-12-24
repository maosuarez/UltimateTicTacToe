'use client';

import { Fragment, useEffect, useRef, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import type { MoveHistory } from '@ultimate-tricki/types';

const BOARDS = 'ABCDEFGHI';
const code = (m: MoveHistory | undefined): string => (m ? `${BOARDS[m.sb]}${m.cell + 1}` : '—');

/** Every move of the match, a pair per line, with the last one in view. */
export function MoveList({ history }: { history: MoveHistory[] }): ReactElement {
  const { t } = useTranslation();
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [history.length]);
  // A resumed match may start its list at a move of O.
  const offset = history[0]?.by === 'O' ? 1 : 0;
  const first = Math.floor(((history[0]?.n ?? 1) - 1) / 2);
  const at = (i: number): MoveHistory | undefined => history[i - offset];
  if (history.length === 0) return <div className="match-empty t-cap">{t('play.waitingFirst')}</div>;
  return (
    <div className="move-list t-mono" ref={listRef} data-testid="move-list" tabIndex={0} role="group" aria-label={t('play.tabMoves')}>
      {Array.from({ length: Math.ceil((history.length + offset) / 2) }, (_, i) => (
        <Fragment key={i}>
          <span className="dim">{first + i + 1}.</span>
          <span style={{ color: 'var(--blue-text)' }}>{code(at(i * 2))}</span>
          <span style={{ color: 'var(--red-text)' }}>{code(at(i * 2 + 1))}</span>
        </Fragment>
      ))}
    </div>
  );
}
