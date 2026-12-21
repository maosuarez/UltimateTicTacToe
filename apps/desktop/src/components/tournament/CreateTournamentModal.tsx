import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ONLINE_TOURNAMENT_LIMITS, SERIES_LIMITS } from '@ultimate-tricki/types';
import { DialogFrame, Icon, Switch } from '@/components/ui';
import { useOnlineTournamentStore } from '@/stores/tournamentStore';
import { parseWholeNumber, validateAbsenceTimeout, validateGamesPerPairing } from '@/utils/tournamentSetup';
import { AgentExplorer } from './AgentExplorer';
import { SeriesSettingsFields } from './SeriesSettingsFields';

export interface CreateTournamentModalProps {
  currentUserId: string;
  onClose: () => void;
}

/** Configure and create an online tournament room, optionally entering an agent immediately. */
export const CreateTournamentModal: FC<CreateTournamentModalProps> = ({ currentUserId, onClose }) => {
  const { t } = useTranslation();
  const create = useOnlineTournamentStore((s) => s.create);
  const actionError = useOnlineTournamentStore((s) => s.actionError);
  const clearActionError = useOnlineTournamentStore((s) => s.clearActionError);
  const { titleMaxLength, minParticipants, maxParticipants } = ONLINE_TOURNAMENT_LIMITS;

  const [title, setTitle] = useState('');
  const [maxParticipantsValue, setMaxParticipantsValue] = useState(8);
  const [isPublic, setIsPublic] = useState(true);
  const [modelHash, setModelHash] = useState<string | null>(null);
  const [gamesPerPairing, setGamesPerPairing] = useState(String(SERIES_LIMITS.default));
  const [absenceTimeout, setAbsenceTimeout] = useState(String(ONLINE_TOURNAMENT_LIMITS.absenceTimeoutMinutes.default));
  // Local, not the store's shared `busy`: this form only waits for its own request.
  const [submitting, setSubmitting] = useState(false);

  const titleError =
    title.trim().length === 0
      ? t('tournament.create.titleRequired')
      : title.length > titleMaxLength
        ? t('tournament.create.titleTooLong', { max: titleMaxLength })
        : null;
  const canSubmit = titleError === null && validateGamesPerPairing(gamesPerPairing) === null && validateAbsenceTimeout(absenceTimeout) === null;

  const submit = async (): Promise<void> => {
    if (!canSubmit || submitting) return;
    setSubmitting(true);
    try {
      const id = await create(
        {
          title: title.trim(),
          maxParticipants: maxParticipantsValue,
          isPublic,
          modelHash,
          gamesPerPairing: parseWholeNumber(gamesPerPairing) ?? SERIES_LIMITS.default,
          absenceTimeoutMinutes: parseWholeNumber(absenceTimeout) ?? ONLINE_TOURNAMENT_LIMITS.absenceTimeoutMinutes.default,
        },
        currentUserId,
      );
      if (id !== null) onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <DialogFrame className="card tournament-modal" label={t('tournament.create.label')} onClose={onClose}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div className="t-h3">{t('tournament.create.title')}</div>
          <button type="button" className="btn ghost sm" aria-label={t('common.close')} onClick={onClose}>
            <Icon name="x" size={14} />
          </button>
        </div>

        {actionError !== null && (
          <div className="tournament-alert err" role="alert">
            <Icon name="x" size={14} /> {actionError}
          </div>
        )}

        <div>
          <label htmlFor="tournament-title" className="t-cap" style={{ display: 'block', marginBottom: 4 }}>
            {t('tournament.create.titleLabel')}
          </label>
          <input
            id="tournament-title"
            className="input"
            value={title}
            maxLength={titleMaxLength}
            placeholder={t('tournament.create.titlePlaceholder')}
            onChange={(e) => {
              setTitle(e.target.value);
              clearActionError();
            }}
          />
          {titleError !== null && title.length > 0 && <div className="t-cap muted">{titleError}</div>}
        </div>

        <div>
          <label htmlFor="tournament-max" className="t-cap" style={{ display: 'block', marginBottom: 4 }}>
            {t('tournament.create.maxParticipants', { min: minParticipants, max: maxParticipants })}
          </label>
          <input
            id="tournament-max"
            className="input"
            type="number"
            min={minParticipants}
            max={maxParticipants}
            value={maxParticipantsValue}
            onChange={(e) =>
              setMaxParticipantsValue(Math.min(maxParticipants, Math.max(minParticipants, Number(e.target.value) || minParticipants)))
            }
          />
        </div>

        <SeriesSettingsFields
          gamesPerPairing={gamesPerPairing}
          onGamesPerPairing={setGamesPerPairing}
          absenceTimeout={absenceTimeout}
          onAbsenceTimeout={setAbsenceTimeout}
          maxParticipants={maxParticipantsValue}
        />

        <label className="row" style={{ gap: 6, fontSize: 12, color: 'var(--text-2)' }}>
          <Switch on={isPublic} onChange={setIsPublic} label={t('tournament.create.public')} />
          {t('tournament.create.public')}
        </label>

        <div className="t-cap muted">{t('tournament.create.enterNow')}</div>
        <AgentExplorer currentUserId={currentUserId} onSelect={setModelHash} selectedHash={modelHash} />

        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn ghost sm" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="button" className="btn primary sm" disabled={!canSubmit || submitting} onClick={() => void submit()}>
            {submitting ? t('tournament.create.creating') : t('tournament.create.submit')}
          </button>
        </div>
      </DialogFrame>
    </div>
  );
};
