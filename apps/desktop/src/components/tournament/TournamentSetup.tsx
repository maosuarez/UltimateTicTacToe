import type { FC } from 'react';
import { TOURNAMENT_LIMITS } from '@ultimate-tricki/types';
import { Icon } from '@/components/ui';
import type { TournamentSetupModel } from '@/hooks/useTournamentSetup';
import { ModelPicker } from './ModelPicker';
import { SeriesLengthField } from './SeriesLengthField';

/** Pick 2-20 saved models and a series length, and start a local round-robin of series. */
export const TournamentSetup: FC<{ setup: TournamentSetupModel; onOpenBuilder?: () => void }> = ({ setup, onOpenBuilder }) => {
  const { models, selected, notUploadable, blockedReason, error, registeringId, registerError, toggle, start, register } = setup;
  const { minModels, maxModels } = TOURNAMENT_LIMITS;

  return (
    <div className="tournament-setup">
      <div className="muted">
        Every pair of models plays a series of games; the first player alternates from game to game. Models are saved
        per device: only the ones listed here, saved on this computer, can enter. Select {minModels} to {maxModels}.
      </div>

      {error !== null && (
        <div className="tournament-alert err" role="alert">
          <Icon name="x" size={14} /> {error}
        </div>
      )}

      {registerError !== null && (
        <div className="tournament-alert warn" role="status">
          <Icon name="flag" size={14} /> {registerError}
        </div>
      )}

      <ModelPicker
        models={models}
        selected={selected}
        registeringId={registeringId}
        onToggle={toggle}
        onRegister={(id) => void register(id)}
        onOpenBuilder={onOpenBuilder}
      />

      {notUploadable.length > 0 && (
        <div className="tournament-alert warn" role="status">
          <Icon name="flag" size={14} />
          <span>
            Results for {notUploadable.map((m) => m.name).join(', ')} cannot be uploaded: a model must be signed AND
            registered online. You can still run the tournament and watch the replays.
          </span>
        </div>
      )}

      <SeriesLengthField
        value={setup.gamesPerPairing}
        onChange={setup.setGamesPerPairing}
        error={setup.seriesError}
        preview={setup.totalGames === null ? null : `${setup.totalGames} games will be played`}
      />

      <div className="row">
        <button className="btn primary" disabled={blockedReason !== null} onClick={start}>
          <Icon name="play" size={14} /> Start tournament
        </button>
        <span className="t-cap" data-testid="selection-hint">
          {blockedReason ?? `${selected.size} models selected`}
        </span>
      </div>
    </div>
  );
};
