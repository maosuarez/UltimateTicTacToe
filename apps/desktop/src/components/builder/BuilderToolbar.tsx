import { useCallback, useState } from 'react';
import type { FC, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/ui';
import { MODEL_NAME_MAX } from '@/utils/aiBuilderGraph';
import { BuilderGuideModal } from './BuilderGuideModal';

export interface BuilderToolbarProps {
  name: string;
  onNameChange: (name: string) => void;
  canSave: boolean;
  onSave: () => void;
  onClear: () => void;
  onBack: () => void;
  /** Opens the saved-models library (folder next to the title). */
  onOpenLibrary: () => void;
  /** True when the canvas has blocks (loading the demo then asks for confirmation). */
  hasBlocks: boolean;
  /** Replaces the canvas with the guide's demo model. */
  onLoadDemo: () => void;
  /** Extra actions rendered before Save (e.g. "Play against this model"). */
  children?: ReactNode;
  /** Actions rendered after Save (e.g. the test-lab toggle). */
  trailing?: ReactNode;
}

export const BuilderToolbar: FC<BuilderToolbarProps> = ({
  name,
  onNameChange,
  canSave,
  onSave,
  onClear,
  onBack,
  onOpenLibrary,
  hasBlocks,
  onLoadDemo,
  children,
  trailing,
}) => {
  const { t } = useTranslation();
  const [confirmClear, setConfirmClear] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const closeGuide = useCallback(() => setGuideOpen(false), []);
  const clear = () => {
    if (!confirmClear) return setConfirmClear(true);
    setConfirmClear(false);
    onClear();
  };

  return (
    <div className="builder-toolbar">
      <button className="btn ghost sm" onClick={onBack}>
        <Icon name="arrow-l" size={14} /> {t('builder.actions.home', { defaultValue: 'Home' })}
      </button>
      <div className="t-h3">{t('builder.title', { defaultValue: 'AI Builder' })}</div>
      <button
        className="btn ghost icon"
        style={{ width: 30, height: 30, padding: 0 }}
        aria-label={t('builder.library.title', { defaultValue: 'My models' })}
        title={t('builder.library.openTitle', { defaultValue: 'Open a saved model' })}
        onClick={onOpenLibrary}
      >
        <Icon name="folder" size={16} />
      </button>
      <input
        className="input builder-name"
        aria-label={t('builder.actions.modelName', { defaultValue: 'Model name' })}
        placeholder={t('builder.actions.nameYourModel', { defaultValue: 'Name your model' })}
        maxLength={MODEL_NAME_MAX}
        value={name}
        onChange={(e) => onNameChange(e.target.value)}
      />
      <button
        className="btn ghost icon"
        style={{ width: 30, height: 30, padding: 0 }}
        aria-label={t('builder.guide.open', { defaultValue: 'Model guide' })}
        title={t('builder.guide.open', { defaultValue: 'Model guide' })}
        onClick={() => setGuideOpen(true)}
      >
        <Icon name="info" size={16} />
      </button>
      <BuilderGuideModal open={guideOpen} onClose={closeGuide} hasBlocks={hasBlocks} onLoadDemo={onLoadDemo} />
      <div className="spacer" />
      <button className={`btn sm ${confirmClear ? 'danger' : 'ghost'}`} onClick={clear} onBlur={() => setConfirmClear(false)}>
        {confirmClear
          ? t('builder.actions.clickAgainToClear', { defaultValue: 'Click again to clear' })
          : t('builder.actions.clearCanvas', { defaultValue: 'Clear canvas' })}
      </button>
      {children}
      <button
        className="btn primary sm"
        disabled={!canSave}
        title={
          canSave
            ? t('builder.actions.saveTitle', { defaultValue: 'Save this model' })
            : t('builder.actions.fixIssuesToSave', { defaultValue: 'Fix the issues below to save' })
        }
        onClick={onSave}
      >
        <Icon name="download" size={14} /> {t('builder.actions.save', { defaultValue: 'Save' })}
      </button>
      {trailing}
    </div>
  );
};
