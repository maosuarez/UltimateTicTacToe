import { useEffect, useState } from 'react';
import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { LocalModel } from '@/types/localModel.types';
import { Icon } from '@/components/ui';
import { ModelLibraryRow } from './ModelLibraryRow';
import type { LibraryAction } from './ModelLibraryRow';

export interface ModelLibraryModalProps {
  open: boolean;
  onClose: () => void;
  models: LocalModel[];
  /** True when the canvas has blocks that opening a model would replace. */
  hasBlocks: boolean;
  onOpen: (model: LocalModel) => boolean;
  onPlay: (model: LocalModel) => boolean;
  onDelete: (id: string) => void;
}

/** Folder next to the builder title: reopen, play against or delete a saved model. */
export const ModelLibraryModal: FC<ModelLibraryModalProps> = ({ open, onClose, models, hasBlocks, onOpen, onPlay, onDelete }) => {
  const { t } = useTranslation();
  // `${action}:${id}` awaiting a second click (replacing the canvas or deleting).
  const [confirming, setConfirming] = useState<string | null>(null);
  const [unreadable, setUnreadable] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setConfirming(null);
    setUnreadable(null);
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const run = (action: LibraryAction, model: LocalModel): void => {
    const key = `${action}:${model.id}`;
    const needsConfirm = action === 'delete' || hasBlocks;
    if (needsConfirm && confirming !== key) return setConfirming(key);
    setConfirming(null);
    if (action === 'delete') return onDelete(model.id);
    if ((action === 'open' ? onOpen : onPlay)(model)) onClose();
    else setUnreadable(model.id);
  };

  return (
    <div className="modal-backdrop builder-guide-backdrop" onClick={onClose}>
      <div className="builder-guide" role="dialog" aria-modal="true" aria-labelledby="model-library-title" onClick={(e) => e.stopPropagation()}>
        <div className="row">
          <div id="model-library-title" className="t-h2">{t('builder.library.title', { defaultValue: 'My models' })}</div>
          <div className="spacer" />
          <button className="btn ghost icon" aria-label={t('builder.guide.close', { defaultValue: 'Close' })} onClick={onClose}>
            <Icon name="x" size={14} />
          </button>
        </div>
        <p className="t-cap guide-text">
          {t('builder.library.intro', {
            defaultValue: 'Open a saved model to keep improving it. Saving your changes adds a new version; the original stays until you delete it.',
          })}
        </p>
        {models.length === 0 && (
          <div className="lab-ast-empty t-cap">{t('builder.library.empty', { defaultValue: 'You have no saved models yet.' })}</div>
        )}
        <ul className="model-library">
          {models.map((m) => (
            <ModelLibraryRow
              key={m.id}
              model={m}
              confirming={confirming}
              unreadable={unreadable === m.id}
              onRun={run}
              onBlur={() => setConfirming(null)}
            />
          ))}
        </ul>
        {models.length > 0 && (
          <p className="t-cap guide-text">
            {t('builder.library.deleteNote', { defaultValue: 'Deleting removes the model from this device. A model already registered online stays registered.' })}
          </p>
        )}
      </div>
    </div>
  );
};
