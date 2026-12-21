// Ported from apps/desktop/src/pages/ReplaysPage.tsx.
'use client';

import React from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Icon } from '@/components/ui';
import { ReplayThumbnail } from '@/components/replay/ReplayThumbnail';
import { useFormat } from '@/hooks/useFormat';
import { useBotName } from '@/hooks/useBotName';
import type { RemoteMatch } from '@/types/match.types';

type LocalResult = 'win' | 'loss' | 'draw';

const RESULT_CHIP: Record<LocalResult, string> = {
  win: 'chip green',
  loss: 'chip red',
  draw: 'chip',
};

function resultLabel(t: TFunction, result: LocalResult): string {
  if (result === 'win') return t('game.victory');
  if (result === 'loss') return t('game.defeat');
  return t('game.draw');
}

function toLocalResult(result: RemoteMatch['result'], userId: string, match: RemoteMatch): LocalResult {
  if (result === 'draw') return 'draw';
  const userIsX = match.playerXId === userId;
  if (result === 'x_wins') return userIsX ? 'win' : 'loss';
  return userIsX ? 'loss' : 'win';
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export interface ReplayCardProps {
  match: RemoteMatch;
  userId: string;
  onView: (match: RemoteMatch) => void;
}

export function ReplayCard({ match, userId, onView }: ReplayCardProps): React.ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  const playerName = useBotName();
  const opponentName = playerName(match.playerXId === userId ? match.playerOName : match.playerXName);
  const localResult = toLocalResult(match.result, userId, match);
  const title = t('replays.vs', { name: opponentName });

  return (
    <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="row" style={{ gap: 14, alignItems: 'flex-start' }}>
        <ReplayThumbnail matchId={match.id} blueColor="var(--blue)" redColor="var(--red)" />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {title}
          </div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <span className={RESULT_CHIP[localResult]} style={{ fontSize: 11 }}>
              {resultLabel(t, localResult)}
            </span>
          </div>
        </div>
      </div>

      <div className="row" style={{ gap: 14, color: 'var(--text-3)' }}>
        <span className="t-cap t-mono"><Icon name="clock" size={11} /> {formatDuration(match.durationSeconds)}</span>
        <span className="t-cap">{format.date(match.endedAt)}</span>
      </div>

      <div className="row" style={{ gap: 6, borderTop: '1px solid var(--border)', paddingTop: 10 }}>
        <button className="btn primary sm" style={{ flex: 1 }} onClick={() => onView(match)}>
          <Icon name="play" size={13} /> {t('replays.viewReplay')}
        </button>
      </div>
    </div>
  );
}
