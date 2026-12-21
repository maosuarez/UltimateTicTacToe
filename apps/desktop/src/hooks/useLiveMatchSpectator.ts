// useLiveMatchSpectator.ts — the followed live game of the open online
// tournament, rebuilt into a board from the result bus move list, plus the
// list of games the spectator can switch between. When no live game is
// available, it falls back to replaying the most recently recorded game from
// its stored move log, move by move (openspec/changes/
// tournament-series-and-host-console, design.md Decision 5).

import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { GameState, OnlineTournamentMatch } from '@ultimate-tricki/types';
import { useOnlineTournamentStore } from '@/stores/tournamentStore';
import type { OnlineLiveMatch } from '@/stores/tournamentStore';
import { buildOnlineMatchBoard } from '@/utils/onlineMatchBoard';

export interface SpectatorPairingLabel {
  key: string;
  xName: string;
  oName: string;
  /** 1-based game number within its series. */
  game: number;
  status: 'running' | 'finished';
}

export interface SpectatorReplay {
  /** Moves applied on the board, 0..total. */
  step: number;
  total: number;
  setStep: (step: number) => void;
}

/** The recorded game reported last (ties: the later one in the list). Pure. */
export function latestRecordedGame(matches: readonly OnlineTournamentMatch[]): OnlineTournamentMatch | null {
  let latest: OnlineTournamentMatch | null = null;
  for (const m of matches) {
    if (latest === null || Date.parse(m.createdAt) >= Date.parse(latest.createdAt)) latest = m;
  }
  return latest;
}

export function useLiveMatchSpectator(): {
  board: GameState;
  moveCount: number;
  xName: string;
  xAuthor: string;
  oName: string;
  oAuthor: string;
  /** `replay`: no live game; the latest recorded game is shown from its move log. */
  status: 'running' | 'finished' | 'replay' | 'none';
  resultLine: string | null;
  /** Set only while `status` is `replay`. */
  replay: SpectatorReplay | null;
  pairings: SpectatorPairingLabel[];
  followedKey: string | null;
  follow: (key: string) => void;
} {
  const { t } = useTranslation();
  const live = useOnlineTournamentStore((s) => s.live);
  const followedKey = useOnlineTournamentStore((s) => s.followedKey);
  const participants = useOnlineTournamentStore((s) => s.participants);
  const matches = useOnlineTournamentStore((s) => s.matches);
  const follow = useOnlineTournamentStore((s) => s.follow);
  const [replayStep, setReplayStep] = useState<{ matchId: string; step: number } | null>(null);

  const nameOf = useCallback(
    (id: string) => participants.find((p) => p.participantId === id)?.modelName ?? t('tournament.explorer.unknown'),
    [participants, t],
  );
  const authorOf = useCallback(
    (id: string) => participants.find((p) => p.participantId === id)?.signedBy.display_name ?? '',
    [participants],
  );

  const followed: OnlineLiveMatch | null = followedKey !== null ? (live[followedKey] ?? null) : null;
  const recorded = useMemo(() => (followed === null ? latestRecordedGame(matches) : null), [followed, matches]);
  const total = recorded?.moveLog.length ?? 0;
  const step = recorded !== null && replayStep?.matchId === recorded.matchId ? Math.min(replayStep.step, total) : total;

  const shown = followed ?? recorded;
  const moves = useMemo(
    () => (followed !== null ? followed.moves : (recorded?.moveLog.slice(0, step) ?? [])),
    [followed, recorded, step],
  );
  const board = useMemo(() => buildOnlineMatchBoard(moves), [moves]);
  const pairings = useMemo(
    () =>
      Object.values(live)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map((m) => ({ key: m.key, xName: nameOf(m.playerXId), oName: nameOf(m.playerOId), game: m.gameIndex + 1, status: m.status })),
    [live, nameOf],
  );

  const winner = followed !== null ? (followed.status === 'finished' ? followed.winner : null) : (recorded?.winner ?? null);
  const resultLine =
    shown === null || winner === null
      ? null
      : winner === 'draw'
        ? t('game.draw')
        : t('tournament.spectator.wins', { name: winner === 'X' ? nameOf(shown.playerXId) : nameOf(shown.playerOId) });

  const recordedId = recorded?.matchId ?? null;
  const setStep = useCallback(
    (next: number) => {
      if (recordedId !== null) setReplayStep({ matchId: recordedId, step: Math.max(0, Math.min(total, next)) });
    },
    [recordedId, total],
  );

  return {
    board,
    moveCount: moves.length,
    xName: shown !== null ? nameOf(shown.playerXId) : '',
    xAuthor: shown !== null ? authorOf(shown.playerXId) : '',
    oName: shown !== null ? nameOf(shown.playerOId) : '',
    oAuthor: shown !== null ? authorOf(shown.playerOId) : '',
    status: followed?.status ?? (recorded !== null ? 'replay' : 'none'),
    resultLine,
    replay: recorded !== null ? { step, total, setStep } : null,
    pairings,
    followedKey,
    follow,
  };
}
