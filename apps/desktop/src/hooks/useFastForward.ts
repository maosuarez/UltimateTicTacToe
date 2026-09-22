// useFastForward.ts — what the FastForwardViewer needs: which match to show,
// who is playing, and a reader for the newest frame of a match. The reader
// pulls from tournamentFrameBuffer, so frames never pass through React state
// here; the viewer polls it once per animation frame.

import { useMemo } from 'react';
import { tournamentFrameBuffer } from '@/services/tournamentFrameBuffer';
import type { FrameBuffer } from '@/services/tournamentFrameBuffer';
import { useTournamentStore } from '@/stores/tournamentStore';
import { buildModelLabels } from '@/utils/tournamentLabels';

export function useFastForward(): {
  matchId: string | null;
  modelXName: string;
  modelOName: string;
  readFrame: FrameBuffer['latest'];
} {
  const matchId = useTournamentStore((s) => s.followedMatchId);
  const matches = useTournamentStore((s) => s.matches);
  const participants = useTournamentStore((s) => s.participants);
  const labels = useMemo(() => buildModelLabels(participants), [participants]);
  const followed = matchId === null ? undefined : matches.find((m) => m.matchId === matchId);

  return {
    matchId,
    modelXName: followed === undefined ? '' : (labels[followed.modelXId] ?? followed.modelXId),
    modelOName: followed === undefined ? '' : (labels[followed.modelOId] ?? followed.modelOId),
    readFrame: tournamentFrameBuffer.latest,
  };
}
