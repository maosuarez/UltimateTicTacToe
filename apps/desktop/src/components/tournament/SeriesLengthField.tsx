import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { SERIES_LIMITS } from '@ultimate-tricki/types';

export interface SeriesLengthFieldProps {
  /** Raw input text, so partial values can be typed. */
  value: string;
  onChange: (value: string) => void;
  /** Why the value cannot be submitted; null when valid. */
  error: string | null;
  /** How many games the current setting means, e.g. "120 games will be played". */
  preview: string | null;
}

/** Games per pairing of a round-robin of series (SERIES_LIMITS). */
export const SeriesLengthField: FC<SeriesLengthFieldProps> = ({ value, onChange, error, preview }) => {
  const { t } = useTranslation();
  return (
  <div className="tournament-field">
    <label className="t-cap" htmlFor="games-per-pairing">
      {t('tournament.series.gamesPerPairing', { min: SERIES_LIMITS.min })}
    </label>
    <input
      id="games-per-pairing"
      className="input"
      type="number"
      min={SERIES_LIMITS.min}
      max={SERIES_LIMITS.max}
      value={value}
      aria-invalid={error !== null}
      onChange={(e) => onChange(e.target.value)}
    />
    {error !== null ? (
      <div className="t-cap tournament-field-error">{error}</div>
    ) : (
      preview !== null && <div className="t-cap muted" data-testid="series-preview">{preview}</div>
    )}
  </div>
  );
};
