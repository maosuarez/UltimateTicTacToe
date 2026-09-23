import type { FC } from 'react';
import { ONLINE_TOURNAMENT_LIMITS } from '@ultimate-tricki/types';
import { seriesTotalGames } from '@/utils/onlineTournamentSchedule';
import { parseWholeNumber, validateAbsenceTimeout, validateGamesPerPairing } from '@/utils/tournamentSetup';
import { SeriesLengthField } from './SeriesLengthField';

export interface SeriesSettingsFieldsProps {
  gamesPerPairing: string;
  onGamesPerPairing: (value: string) => void;
  absenceTimeout: string;
  onAbsenceTimeout: (value: string) => void;
  /** The room's participant cap, for the "up to" preview. */
  maxParticipants: number;
}

/** Series length and host absence timeout of a new online tournament. */
export const SeriesSettingsFields: FC<SeriesSettingsFieldsProps> = ({
  gamesPerPairing, onGamesPerPairing, absenceTimeout, onAbsenceTimeout, maxParticipants,
}) => {
  const seriesError = validateGamesPerPairing(gamesPerPairing);
  const timeoutError = validateAbsenceTimeout(absenceTimeout);
  const series = parseWholeNumber(gamesPerPairing);
  const preview =
    seriesError === null && series !== null
      ? `With ${maxParticipants} participants: up to ${seriesTotalGames(maxParticipants, series)} games, ` +
        `${(series * (maxParticipants - 1)) / 2} on each device.`
      : null;
  const { min, max } = ONLINE_TOURNAMENT_LIMITS.absenceTimeoutMinutes;

  return (
    <>
      <SeriesLengthField value={gamesPerPairing} onChange={onGamesPerPairing} error={seriesError} preview={preview} />
      <div className="tournament-field">
        <label className="t-cap" htmlFor="absence-timeout">
          Absence timeout (minutes)
        </label>
        <input
          id="absence-timeout"
          className="input"
          type="number"
          min={min}
          max={max}
          value={absenceTimeout}
          aria-invalid={timeoutError !== null}
          onChange={(e) => onAbsenceTimeout(e.target.value)}
        />
        <div className={`t-cap ${timeoutError === null ? 'muted' : 'tournament-field-error'}`}>
          {timeoutError ?? 'After this long without activity, you can run a participant\'s pending games on your device.'}
        </div>
      </div>
    </>
  );
};
