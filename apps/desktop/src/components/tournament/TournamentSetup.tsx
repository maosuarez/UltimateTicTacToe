import type { FC } from 'react';
import { TOURNAMENT_LIMITS } from '@ultimate-tricki/types';
import { Icon } from '@/components/ui';
import type { TournamentSetupModel } from '@/hooks/useTournamentSetup';
import { ModelPicker } from './ModelPicker';

/** Pick 2-20 saved models and start a local round-robin tournament. */
export const TournamentSetup: FC<{ setup: TournamentSetupModel }> = ({ setup }) => {
  const { models, selected, notUploadable, blockedReason, error, registeringId, registerError, toggle, start, register } = setup;
  const { minModels, maxModels } = TOURNAMENT_LIMITS;

  return (
    <div className="tournament-setup">
      <div className="muted">
        Every model plays every other model twice (each one starts once). Models are saved per device: only the ones
        listed here, saved on this computer, can enter. Select {minModels} to {maxModels}.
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
