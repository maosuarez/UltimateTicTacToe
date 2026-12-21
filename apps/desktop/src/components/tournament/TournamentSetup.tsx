import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { TOURNAMENT_LIMITS } from '@ultimate-tricki/types';
import { Icon } from '@/components/ui';
import type { TournamentSetupModel } from '@/hooks/useTournamentSetup';
import { ModelPicker } from './ModelPicker';
import { SeriesLengthField } from './SeriesLengthField';

/** Pick 2-20 saved models and a series length, and start a local round-robin of series. */
export const TournamentSetup: FC<{ setup: TournamentSetupModel; onOpenBuilder?: () => void }> = ({ setup, onOpenBuilder }) => {
  const { t } = useTranslation();
  const { models, selected, notUploadable, blockedReason, error, registeringId, registerError, toggle, start, register } = setup;
  const { minModels, maxModels } = TOURNAMENT_LIMITS;

  return (
    <div className="tournament-setup">
      <div className="muted">
        {t('tournament.setup.intro', { min: minModels, max: maxModels })}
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
          <span>{t('tournament.setup.notUploadable', { names: notUploadable.map((m) => m.name).join(', ') })}</span>
        </div>
      )}

      <SeriesLengthField
        value={setup.gamesPerPairing}
        onChange={setup.setGamesPerPairing}
        error={setup.seriesError}
        preview={setup.totalGames === null ? null : t('tournament.setup.gamesWillBePlayed', { count: setup.totalGames })}
      />

      <div className="row">
        <button className="btn primary" disabled={blockedReason !== null} onClick={start}>
          <Icon name="play" size={14} /> {t('tournament.setup.start')}
        </button>
        <span className="t-cap" data-testid="selection-hint">
          {blockedReason ?? t('tournament.setup.selected', { count: selected.size })}
        </span>
      </div>
    </div>
  );
};
