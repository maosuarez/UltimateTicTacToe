import type { FC } from 'react';
import type { RematchOffer } from '@/hooks/useRematchOffer';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { BotTier } from '@ultimate-tricki/ui/avatars';
import { canAskRematch, type RatingResult } from '@ultimate-tricki/game-core';
import type { Player, TerminationReason } from '@ultimate-tricki/types';
import type { AgentFailure } from '@/types/agent.types';
import { Dialog } from '@/components/ui';
import { usePlayerName } from '@/hooks/usePlayerName';
import { AgentFailureDetails } from './AgentFailureDetails';
import { ResultPlayerCard, ResultStat } from './ResultPlayerCard';
import { ResultRating } from './ResultRating';

export type ResultKind = 'victory' | 'defeat' | 'draw';

export interface ResultModalProps {
  kind: ResultKind;
  winner: Player | 'draw';
  terminationReason: TerminationReason | null;
  /** Set when the agent lost by failing to move. */
  agentFailure?: AgentFailure | null;
  playerX: string;
  playerO: string;
  /** Accounts of the players, when they have one. */
  playerXId?: string | null;
  playerOId?: string | null;
  xCaptures: number;
  oCaptures: number;
  movesCount: number;
  /** Real time from the start of the game to its end; null when unknown. */
  durationSeconds: number | null;
  mode: 'local' | 'ai' | 'online' | 'custom_agent';
  rating?: RatingResult | null;
  /** Rated or Casual, shown next to the mode. */
  ratedLabel?: string;
  /** Which side, if any, is the AI opponent — drives the bot avatar on the matching `ResultPlayerCard`. */
  botSide?: 'X' | 'O' | null;
  botTier?: BotTier;
  onClose: () => void;
  onRematch?: () => void;
  /** Online, a rematch needs both players: where the request stands. */
  rematch?: RematchOffer;
  /** Only for test-play games against an AI Builder model. */
  onBackToBuilder?: () => void;
  blueColor: string;
  redColor: string;
  onNavigateHome: () => void;
  onNavigateReplay?: () => void;
}

const GLOW: Record<ResultKind, string> = {
  victory: 'radial-gradient(ellipse at top, rgba(34,197,94,0.22) 0%, transparent 70%)',
  defeat: 'radial-gradient(ellipse at top, color-mix(in srgb, var(--danger) 22%, transparent) 0%, transparent 70%)',
  draw: 'radial-gradient(ellipse at top, rgba(161,161,170,0.15) 0%, transparent 70%)',
};
const ICON: Record<ResultKind, string> = { victory: '🏆', defeat: '💀', draw: '🤝' };
const TITLE_KEY: Record<ResultKind, string> = { victory: 'game.victory', defeat: 'game.defeat', draw: 'game.draw' };
const MODE_KEY: Record<ResultModalProps['mode'], string> = {
  online: 'game.modeOnline',
  local: 'result.modeLocal',
  ai: 'result.modeAgent',
  custom_agent: 'result.modeAgent',
};

const fmt = (s: number): string => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

/** Pure presentation of the header copy for a finished match. */
export function resultHeader(t: TFunction, kind: ResultKind, winner: Player | 'draw', mode: ResultModalProps['mode'], terminationReason: TerminationReason | null, ratedLabel?: string): { title: string; subtitle: string } {
  // Local hotseat has no single viewer: announce the winning side instead.
  const title = mode === 'local' && winner !== 'draw' ? t('result.playerWon', { side: winner }) : t(TITLE_KEY[kind]);
  const subtitle = t(ratedLabel ? 'result.subtitleRated' : 'result.subtitle', {
    status: t(terminationReason ? `result.termination.${terminationReason}` : 'result.finished'),
    mode: t(MODE_KEY[mode]),
    rated: ratedLabel,
  });
  return { title, subtitle };
}

export const ResultModal: FC<ResultModalProps> = ({
  kind, winner, terminationReason, agentFailure, playerX, playerO, playerXId, playerOId, xCaptures, oCaptures, movesCount,
  durationSeconds, mode, rating = null, ratedLabel, botSide, botTier, onClose, onRematch, rematch, onBackToBuilder, blueColor, redColor,
  onNavigateHome, onNavigateReplay,
}) => {
  const { t } = useTranslation();
  const playerName = usePlayerName();
  const { title, subtitle } = resultHeader(t, kind, winner, mode, terminationReason, ratedLabel);
  const stats = [
    { label: t('result.moves'), value: String(movesCount) },
    { label: t('result.boardsX'), value: String(xCaptures) },
    { label: t('result.boardsO'), value: String(oCaptures) },
    { label: t('result.duration'), value: durationSeconds !== null ? fmt(durationSeconds) : '--:--' },
  ];

  return (
    <Dialog
      label={title}
      onClose={onClose}
      focusSelf
      backdropTestId="result-modal-backdrop"
      backdrop="var(--overlay)"
      data-kind={kind}
      width="420px"
      style={{ backgroundColor: 'var(--surface)', backgroundImage: GLOW[kind], boxShadow: 'var(--shadow-lg)', gap: 18 }}
    >
      <div style={{ textAlign: 'center' }}>
        <div style={{
          width: 68, height: 68, borderRadius: '50%', background: 'var(--surface-2)', border: '1px solid var(--border)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32, margin: '0 auto 12px',
        }}>
          {ICON[kind]}
        </div>
        <h2 className="t-display" style={{ fontSize: 22 }}>{title}</h2>
        <div className="t-cap" style={{ marginTop: 4 }}>{subtitle}</div>
      </div>

      {agentFailure && <AgentFailureDetails failure={agentFailure} />}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 8, alignItems: 'center' }}>
        <ResultPlayerCard name={playerName(playerX)} userId={playerXId} captures={xCaptures} side="X" win={winner === 'X'} blueColor={blueColor} redColor={redColor} botTier={botSide === 'X' ? botTier : undefined} />
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-3)' }}>{t('common.vs')}</div>
        <ResultPlayerCard name={playerName(playerO)} userId={playerOId} captures={oCaptures} side="O" win={winner === 'O'} blueColor={blueColor} redColor={redColor} botTier={botSide === 'O' ? botTier : undefined} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(80px, 1fr))', gap: 8 }}>
        {stats.map((s) => <ResultStat key={s.label} label={s.label} value={s.value} />)}
      </div>
      <ResultRating result={rating} />
      {rematch && (
        <div role="status" className="t-cap" style={{ textAlign: 'center' }}>
          {rematch.phase === 'idle' ? null : t(`rematch.${rematch.phase}`, { name: rematch.rival })}
        </div>
      )}

      <div style={{ display: 'flex', gap: 8 }}>
        <button className="btn ghost" style={{ flex: 1 }} onClick={() => { onNavigateHome(); onClose(); }}>{t('nav.home')}</button>
        {onNavigateReplay && (
          <button className="btn ghost" style={{ flex: 1 }} onClick={() => { onNavigateReplay(); onClose(); }}>{t('result.viewReplay')}</button>
        )}
        {onBackToBuilder && (
          <button className="btn ghost" style={{ flex: 1 }} onClick={onBackToBuilder}>{t('result.backToBuilder')}</button>
        )}
        {onRematch && (
          <button className="btn primary" style={{ flex: 1 }} onClick={onRematch} disabled={rematch !== undefined && !canAskRematch(rematch.phase)}>
            {t(rematch?.phase === 'invited' ? 'rematch.accept' : 'result.rematch')}
          </button>
        )}
      </div>
    </Dialog>
  );
};
