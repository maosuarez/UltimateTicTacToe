// tournamentLabels.ts — pure display wording for tournament participants and results.

import type { TournamentMatchResult } from '@ultimate-tricki/types';
import type { TournamentParticipantInfo } from '@/utils/tournamentLive';

/** Display names; two models sharing a name get a short hash suffix so they stay distinguishable. */
export function buildModelLabels(models: readonly TournamentParticipantInfo[]): Record<string, string> {
  const counts = new Map<string, number>();
  for (const m of models) counts.set(m.name, (counts.get(m.name) ?? 0) + 1);
  return Object.fromEntries(
    models.map((m) => [m.id, (counts.get(m.name) ?? 0) > 1 ? `${m.name} (${m.id.slice(0, 6)})` : m.name]),
  );
}

export function describeMatchResult(
  result: TournamentMatchResult | null,
  xLabel: string,
  oLabel: string,
): string {
  if (result === null) return 'In progress';
  if (result === 'draw') return 'Draw';
  return `${result === 'x_wins' ? xLabel : oLabel} won`;
}
