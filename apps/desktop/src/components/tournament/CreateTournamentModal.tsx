import { type FC, useEffect, useState } from 'react';
import { ONLINE_TOURNAMENT_LIMITS, SERIES_LIMITS } from '@ultimate-tricki/types';
import { Icon } from '@/components/ui';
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const titleError =
    title.trim().length === 0
      ? 'Title is required.'
      : title.length > titleMaxLength
        ? `Title must be at most ${titleMaxLength} characters.`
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
      <div className="card tournament-modal" role="dialog" aria-modal="true" aria-label="Create tournament" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div className="t-h3">Create Tournament</div>
          <button type="button" className="btn ghost sm" onClick={onClose}>
            <Icon name="x" size={14} />
          </button>
        </div>

        {actionError !== null && (
          <div className="tournament-alert err" role="alert">
            <Icon name="x" size={14} /> {actionError}
          </div>
        )}

        <div>
          <label className="t-cap" style={{ display: 'block', marginBottom: 4 }}>
            Title
          </label>
          <input
            className="input"
            value={title}
            maxLength={titleMaxLength}
            placeholder="Weekend Showdown"
            onChange={(e) => {
              setTitle(e.target.value);
              clearActionError();
            }}
          />
          {titleError !== null && title.length > 0 && <div className="t-cap muted">{titleError}</div>}
        </div>

        <div>
          <label className="t-cap" style={{ display: 'block', marginBottom: 4 }}>
            Max participants ({minParticipants}-{maxParticipants})
          </label>
          <input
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
          <span
            className={`switch${isPublic ? ' on' : ''}`}
            onClick={() => setIsPublic((p) => !p)}
            style={{ cursor: 'pointer' }}
          />
          Public (listed in the open lobby)
        </label>

        <div className="t-cap muted">Enter an agent now (optional):</div>
        <AgentExplorer currentUserId={currentUserId} onSelect={setModelHash} selectedHash={modelHash} />

        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn ghost sm" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn primary sm" disabled={!canSubmit || submitting} onClick={() => void submit()}>
            {submitting ? 'Creating...' : 'Create'}
          </button>
        </div>
      </div>
    </div>
  );
};
