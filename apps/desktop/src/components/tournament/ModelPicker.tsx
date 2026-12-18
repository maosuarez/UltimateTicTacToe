import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { LocalModel } from '@/types/localModel.types';
import { Icon } from '@/components/ui';
import { retirementOf } from '@/utils/irMigration';
import { retiredReasonText } from '@/utils/retiredText';
import { uploadEligibility } from '@/utils/tournamentSetup';
import type { UploadEligibility } from '@/utils/tournamentSetup';

export interface ModelPickerProps {
  models: LocalModel[];
  selected: ReadonlySet<string>;
  registeringId: string | null;
  onToggle: (id: string) => void;
  onRegister: (id: string) => void;
}

const STATUS: Record<UploadEligibility, { chip: string; label: string; hint: string }> = {
  registered: { chip: 'chip green', label: 'Signed and registered', hint: 'Results can be uploaded.' },
  unregistered: { chip: 'chip amber', label: 'Signed, not registered', hint: 'Can play; register it online to upload results.' },
  unsigned: { chip: 'chip red', label: 'Unsigned', hint: 'Can play; results cannot be uploaded.' },
};

/** Checklist of the models saved on this device, with their upload status. */
export const ModelPicker: FC<ModelPickerProps> = ({ models, selected, registeringId, onToggle, onRegister }) => {
  const { t } = useTranslation();
  if (models.length === 0) {
    return (
      <div className="card tournament-empty">
        <div className="t-h3">No saved models on this device</div>
        <div className="muted">Build and save a model in the AI Builder, then come back to enter it in a tournament.</div>
      </div>
    );
  }
  return (
    <ul className="model-list" aria-label="Saved models">
      {models.map((m) => {
        const retired = retirementOf(m.irJson);
        const status = retired === null
          ? STATUS[uploadEligibility(m)]
          : { chip: 'chip red', label: t('retiredModel.badge'), hint: retiredReasonText(t, retired) };
        const isOn = selected.has(m.id);
        return (
          <li key={m.id} className={`model-row${isOn ? ' on' : ''}`}>
            <label className="model-check">
              <input type="checkbox" checked={isOn} disabled={retired !== null} onChange={() => onToggle(m.id)} aria-label={`Select ${m.name}`} />
              <span className="model-name">{m.name}</span>
              <span className="t-mono muted model-hash">#{m.hash.slice(0, 6)}</span>
              {retired !== null && <span className="t-cap">{status.hint}</span>}
            </label>
            <span className={status.chip} title={status.hint}>{status.label}</span>
            {retired === null && uploadEligibility(m) === 'unregistered' && (
              <button className="btn sm" disabled={registeringId !== null} onClick={() => onRegister(m.id)}>
                <Icon name="globe" size={12} /> {registeringId === m.id ? 'Registering...' : 'Register online'}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
};
