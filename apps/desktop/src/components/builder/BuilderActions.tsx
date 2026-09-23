import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { ScreenName } from '@ultimate-tricki/types';
import { Icon } from '@/components/ui';
import type { SaveStatus } from '@/hooks/useSaveModel';
import { useTestPlay } from '@/hooks/useTestPlay';

export interface BuilderActionsProps {
  navigate: (screen: ScreenName) => void;
  status: SaveStatus;
  onRetry: () => void;
}

const StatusNote: FC<{ status: SaveStatus; onRetry: () => void }> = ({ status, onRetry }) => {
  const { t } = useTranslation();
  switch (status.kind) {
    case 'idle':
      return null;
    case 'saving':
      return <span className="builder-status">{t('builder.actions.saving', { defaultValue: 'Saving...' })}</span>;
    case 'registered':
      return (
        <span className="builder-status ok">
          <Icon name="check" size={12} />{' '}
          {t('builder.actions.savedAndRegistered', {
            name: status.modelName,
            defaultValue: `Saved and registered "${status.modelName}"`,
          })}
        </span>
      );
    case 'local_only':
      return (
        <>
          <span className="builder-status warn">
            <Icon name="flag" size={12} />{' '}
            {t('builder.actions.savedLocalOnly', {
              reason: status.reason,
              defaultValue: `Saved on this device only, not registered: ${status.reason}`,
            })}
          </span>
          <button className="btn ghost sm" onClick={onRetry}>
            {t('builder.actions.retryRegistration', { defaultValue: 'Retry registration' })}
          </button>
        </>
      );
    case 'blocked':
    case 'failed':
      return (
        <span className="builder-status err">
          <Icon name="x" size={12} />{' '}
          {status.kind === 'failed'
            ? t('builder.actions.couldNotSave', {
                message: status.message,
                defaultValue: `Could not save: ${status.message}`,
              })
            : status.message}
        </span>
      );
  }
};

/** Toolbar extras: save feedback and "Play against this model". */
export const BuilderActions: FC<BuilderActionsProps> = ({ navigate, status, onRetry }) => {
  const { t } = useTranslation();
  const { disabledReason, play } = useTestPlay(navigate);
  return (
    <>
      <span role="status" aria-live="polite" className="builder-status-wrap">
        <StatusNote status={status} onRetry={onRetry} />
      </span>
      <button
        className="btn sm"
        disabled={disabledReason !== null}
        title={
          disabledReason ??
          t('builder.actions.playAgainstModelDesc', {
            defaultValue: 'Play a game against the model on the canvas (no save needed)',
          })
        }
        onClick={play}
      >
        <Icon name="play" size={14} /> {t('builder.actions.playAgainstModel', { defaultValue: 'Play against this model' })}
      </button>
    </>
  );
};
