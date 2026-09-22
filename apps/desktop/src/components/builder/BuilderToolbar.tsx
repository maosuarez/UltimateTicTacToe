import { useState } from 'react';
import type { FC, ReactNode } from 'react';
import { Icon } from '@/components/ui';
import { MODEL_NAME_MAX } from '@/utils/aiBuilderGraph';

export interface BuilderToolbarProps {
  name: string;
  onNameChange: (name: string) => void;
  canSave: boolean;
  onSave: () => void;
  onClear: () => void;
  onBack: () => void;
  /** Extra actions rendered before Save (e.g. "Play against this model"). */
  children?: ReactNode;
}

export const BuilderToolbar: FC<BuilderToolbarProps> = ({
  name,
  onNameChange,
  canSave,
  onSave,
  onClear,
  onBack,
  children,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);
  const clear = () => {
    if (!confirmClear) return setConfirmClear(true);
    setConfirmClear(false);
    onClear();
  };

  return (
    <div className="builder-toolbar">
      <button className="btn ghost sm" onClick={onBack}>
        <Icon name="arrow-l" size={14} /> Home
      </button>
      <div className="t-h3">AI Builder</div>
      <input
        className="input builder-name"
        aria-label="Model name"
        placeholder="Name your model"
        maxLength={MODEL_NAME_MAX}
        value={name}
        onChange={(e) => onNameChange(e.target.value)}
      />
      <div className="spacer" />
      <button className={`btn sm ${confirmClear ? 'danger' : 'ghost'}`} onClick={clear} onBlur={() => setConfirmClear(false)}>
        {confirmClear ? 'Click again to clear' : 'Clear canvas'}
      </button>
      {children}
      <button
        className="btn primary sm"
        disabled={!canSave}
        title={canSave ? 'Save this model' : 'Fix the issues below to save'}
        onClick={onSave}
      >
        <Icon name="download" size={14} /> Save
      </button>
    </div>
  );
};
