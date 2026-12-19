'use client';

import type { FC, ReactNode } from 'react';
import type { Player, TerminationReason } from '@ultimate-tricki/types';
import { Dialog } from '@/components/ui';
import type { RatingResult } from '@ultimate-tricki/game-core';
import { ResultPlayerCard, ResultStat } from './ResultPlayerCard';
import { ResultRating } from './ResultRating';

export type ResultKind = 'victory' | 'defeat' | 'draw';

export interface ResultModalProps {
  kind: ResultKind;
  winner: Player | 'draw';
  terminationReason: TerminationReason | null;
  playerX: string;
  playerO: string;
  xCaptures: number;
  oCaptures: number;
  movesCount: number;
  durationSeconds: number;
  mode: 'local' | 'ai' | 'online' | 'custom_agent';
  /** What the server stored for the viewer's rating; null until known. */
  rating?: RatingResult | null;
  /** Translated Rated or Casual, shown next to the mode. */
  ratedLabel?: string;
  onClose: () => void;
  onRematch?: () => void;
  /** Only for test-play games against an AI Builder model. */
  onBackToBuilder?: () => void;
  blueColor: string;
  redColor: string;
  onNavigateHome: () => void;
  onNavigateReplay?: () => void;
  /** Platform-specific actions rendered beneath the main buttons (e.g. save match). */
  extraActions?: ReactNode;
}

const GLOW: Record<ResultKind, string> = {
  victory: 'radial-gradient(ellipse at top, rgba(34,197,94,0.22) 0%, transparent 70%)',
  defeat: 'radial-gradient(ellipse at top, color-mix(in srgb, var(--danger) 22%, transparent) 0%, transparent 70%)',
  draw: 'radial-gradient(ellipse at top, rgba(161,161,170,0.15) 0%, transparent 70%)',
};
const ICON: Record<ResultKind, string> = { victory: '🏆', defeat: '💀', draw: '🤝' };
const TITLE: Record<ResultKind, string> = { victory: 'Victory', defeat: 'Defeat', draw: 'Draw' };
const TERMINATION_LABEL: Record<TerminationReason, string> = {
  grid_victory: 'Grid Victory',
  resignation: 'Resignation',
  timeout: 'Timeout',
  abandonment: 'Disconnected',
  agent_failure: 'Agent Failure',
};

const fmt = (s: number): string =>
  `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

/** Pure presentation of the header copy for a finished match. */
export function resultHeader(kind: ResultKind, winner: Player | 'draw', mode: ResultModalProps['mode'], terminationReason: TerminationReason | null, ratedLabel?: string): { title: string; subtitle: string } {
  const modeLabel = mode === 'online' ? 'Online' : mode === 'local' ? 'Local Match' : 'vs Agent';
  // Local hotseat has no single viewer: announce the winning side instead.
  const title = mode === 'local' && winner !== 'draw' ? `Player ${winner} Won` : TITLE[kind];
  const subtitle = `${terminationReason ? TERMINATION_LABEL[terminationReason] : 'Match Finished'} · ${modeLabel}${ratedLabel ? ` · ${ratedLabel}` : ''}`;
  return { title, subtitle };
}

export const ResultModal: FC<ResultModalProps> = ({
  kind, winner, terminationReason, playerX, playerO, xCaptures, oCaptures, movesCount,
  durationSeconds, mode, rating = null, ratedLabel, onClose, onRematch, onBackToBuilder, blueColor, redColor,
  onNavigateHome, onNavigateReplay, extraActions,
}) => {
  const { title, subtitle } = resultHeader(kind, winner, mode, terminationReason, ratedLabel);
  const stats = [
    { label: 'Moves', value: String(movesCount) },
    { label: 'Boards X', value: String(xCaptures) },
    { label: 'Boards O', value: String(oCaptures) },
    { label: 'Duration', value: durationSeconds > 0 ? fmt(durationSeconds) : '--:--' },
  ];

  return (
    <Dialog
      label={title}
      over="match"
      focusSelf
      backdropTestId="result-modal-backdrop"
      data-kind={kind}
      onClose={onClose}
      blur={8}
      width="420px"
      style={{ backgroundImage: GLOW[kind], boxShadow: 'var(--shadow-lg)', gap: 18 }}
    >
      <div style={{ textAlign: 'center' }}>
        <div style={{
          width: 68, height: 68, borderRadius: '50%', background: 'var(--surface-2)', border: '1px solid var(--border)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32, margin: '0 auto 12px',
        }}>
          {ICON[kind]}
        </div>
        <div className="t-display" style={{ fontSize: 22 }}>{title}</div>
        <div className="t-cap" style={{ marginTop: 4 }}>{subtitle}</div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 8, alignItems: 'center' }}>
        <ResultPlayerCard name={playerX} captures={xCaptures} side="X" win={winner === 'X'} blueColor={blueColor} redColor={redColor} />
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-3)' }}>vs</div>
        <ResultPlayerCard name={playerO} captures={oCaptures} side="O" win={winner === 'O'} blueColor={blueColor} redColor={redColor} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(80px, 1fr))', gap: 8 }}>
        {stats.map((s) => <ResultStat key={s.label} label={s.label} value={s.value} />)}
      </div>

      <ResultRating result={rating} />

      <div style={{ display: 'flex', gap: 8 }}>
        <button className="btn ghost" style={{ flex: 1 }} onClick={() => { onNavigateHome(); onClose(); }}>Home</button>
        {onNavigateReplay && (
          <button className="btn ghost" style={{ flex: 1 }} onClick={() => { onNavigateReplay(); onClose(); }}>View Replay</button>
        )}
        {onBackToBuilder && (
          <button className="btn ghost" style={{ flex: 1 }} onClick={onBackToBuilder}>Back to Builder</button>
        )}
        {onRematch && (
          <button className="btn primary" style={{ flex: 1 }} onClick={onRematch}>Rematch</button>
        )}
      </div>
      {extraActions && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8 }}>{extraActions}</div>
      )}
    </Dialog>
  );
};
