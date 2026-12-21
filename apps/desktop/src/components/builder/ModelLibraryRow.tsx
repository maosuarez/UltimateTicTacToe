import { useState } from 'react';
import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { LocalModel } from '@/types/localModel.types';
import { useFormat } from '@/hooks/useFormat';
import { Icon } from '@/components/ui';
import { retirementOf } from '@/utils/irMigration';
import { retiredReasonText } from '@/utils/retiredText';

export type LibraryAction = 'open' | 'play' | 'delete';

export interface ModelLibraryRowProps {
  model: LocalModel;
  /** `${action}:${id}` awaiting a second click, anywhere in the library. */
  confirming: string | null;
  unreadable: boolean;
  onRun: (action: LibraryAction, model: LocalModel) => void;
  onBlur: () => void;
}

/** One saved model. A retired one can only be exported (copied as JSON) or deleted. */
export const ModelLibraryRow: FC<ModelLibraryRowProps> = ({ model: m, confirming, unreadable, onRun, onBlur }) => {
  const { t } = useTranslation();
  const format = useFormat();
  const [exported, setExported] = useState<'copied' | 'failed' | null>(null);
  const retired = retirementOf(m.irJson);
  const isConfirming = (action: LibraryAction): boolean => confirming === `${action}:${m.id}`;

  const label = (action: LibraryAction, text: string): string =>
    isConfirming(action) ? t('builder.library.confirmReplace', { defaultValue: 'Click again to replace canvas' }) : text;

  const exportJson = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(m.irJson);
      setExported('copied');
    } catch {
      setExported('failed');
    }
  };

  return (
    <li className="model-library-row">
      <div className="model-library-info">
        <span className="t-h3">{m.name}</span>
        <span className="t-cap">
          {format.date(m.savedAt)} {format.time(m.savedAt)} · {m.hash.slice(0, 8)}
          {retired !== null && <> · {retiredReasonText(t, retired)}</>}
          {unreadable && (
            <span style={{ color: 'var(--danger-text)' }}> · {t('builder.library.unreadable', { defaultValue: 'This model could not be read.' })}</span>
          )}
          {exported === 'failed' && <span role="alert" style={{ color: 'var(--danger-text)' }}> · {t('retiredModel.exportFailed')}</span>}
        </span>
      </div>
      {retired !== null ? (
        <>
          <span className="chip red">{t('retiredModel.badge')}</span>
          <button className="btn sm" onClick={() => void exportJson()}>
            {exported === 'copied' ? t('retiredModel.exported') : t('retiredModel.export')}
          </button>
        </>
      ) : (
        <>
          <button className={`btn sm ${isConfirming('open') ? 'danger' : 'primary'}`} onClick={() => onRun('open', m)} onBlur={onBlur}>
            <Icon name="folder" size={13} /> {label('open', t('builder.library.open', { defaultValue: 'Open' }))}
          </button>
          <button className={`btn sm ${isConfirming('play') ? 'danger' : ''}`} onClick={() => onRun('play', m)} onBlur={onBlur}>
            <Icon name="play" size={13} /> {label('play', t('builder.library.play', { defaultValue: 'Play' }))}
          </button>
        </>
      )}
      <button
        className={`btn sm ${isConfirming('delete') ? 'danger' : 'ghost'}`}
        aria-label={t('builder.library.delete', { name: m.name, defaultValue: `Delete ${m.name}` })}
        onClick={() => onRun('delete', m)}
        onBlur={onBlur}
      >
        <Icon name="x" size={13} /> {isConfirming('delete') ? t('builder.library.confirmDelete', { defaultValue: 'Click again to delete' }) : null}
      </button>
    </li>
  );
};
