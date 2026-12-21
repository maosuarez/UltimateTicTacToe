import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogFrame, Icon } from '@/components/ui';
import { useOnlineTournamentStore } from '@/stores/tournamentStore';
import { AgentExplorer } from './AgentExplorer';

export interface JoinTournamentPanelProps {
  tournamentId: string;
  currentUserId: string;
  onClose: () => void;
}

/** Pick a registered agent and enter it into an open tournament, then open it. */
export const JoinTournamentPanel: FC<JoinTournamentPanelProps> = ({ tournamentId, currentUserId, onClose }) => {
  const { t } = useTranslation();
  const join = useOnlineTournamentStore((s) => s.join);
  const open = useOnlineTournamentStore((s) => s.open);
  const busy = useOnlineTournamentStore((s) => s.busy);
  const actionError = useOnlineTournamentStore((s) => s.actionError);
  const [selectedHash, setSelectedHash] = useState<string | null>(null);

  const confirm = async (): Promise<void> => {
    if (selectedHash === null) return;
    const ok = await join(tournamentId, selectedHash);
    if (ok) {
      await open(tournamentId, currentUserId);
      onClose();
    }
  };

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <DialogFrame className="card tournament-modal" label={t('tournament.join.label')} onClose={onClose}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div className="t-h3">{t('tournament.join.title')}</div>
          <button type="button" className="btn ghost sm" aria-label={t('common.close')} onClick={onClose}>
            <Icon name="x" size={14} />
          </button>
        </div>
        {actionError !== null && (
          <div className="tournament-alert err" role="alert">
            <Icon name="x" size={14} /> {actionError}
          </div>
        )}
        <AgentExplorer currentUserId={currentUserId} onSelect={setSelectedHash} selectedHash={selectedHash} />
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn ghost sm" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="button" className="btn primary sm" disabled={selectedHash === null || busy} onClick={() => void confirm()}>
            {busy ? t('tournament.join.joining') : t('tournament.join.submit')}
          </button>
        </div>
      </DialogFrame>
    </div>
  );
};
