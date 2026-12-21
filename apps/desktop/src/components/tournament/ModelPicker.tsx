import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { LocalModel } from '@/types/localModel.types';
import { EmptyState, Icon } from '@/components/ui';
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
  /** Opens the AI Builder; offered when no model is saved yet. */
  onOpenBuilder?: () => void;
}

const STATUS: Record<UploadEligibility, { chip: string; labelKey: string; hintKey: string }> = {
  registered: { chip: 'chip green', labelKey: 'tournament.picker.registered', hintKey: 'tournament.picker.registeredHint' },
  unregistered: { chip: 'chip amber', labelKey: 'tournament.picker.unregistered', hintKey: 'tournament.picker.unregisteredHint' },
  unsigned: { chip: 'chip red', labelKey: 'tournament.picker.unsigned', hintKey: 'tournament.picker.unsignedHint' },
};

/** Checklist of the models saved on this device, with their upload status. */
export const ModelPicker: FC<ModelPickerProps> = ({ models, selected, registeringId, onToggle, onRegister, onOpenBuilder }) => {
  const { t } = useTranslation();
  if (models.length === 0) {
    return (
      <div className="card tournament-empty">
        <EmptyState
          compact
          kind="replays"
          headingLevel={2}
          title={t('empty.models.title')}
          body={t('empty.models.body')}
          testId="empty-models"
          actions={onOpenBuilder ? [{ label: t('empty.models.build'), onClick: onOpenBuilder, primary: true }] : []}
        />
      </div>
    );
  }
  return (
    <ul className="model-list" aria-label={t('tournament.picker.saved')}>
      {models.map((m) => {
        const retired = retirementOf(m.irJson);
        const eligibility = STATUS[uploadEligibility(m)];
        const status = retired === null
          ? { chip: eligibility.chip, label: t(eligibility.labelKey), hint: t(eligibility.hintKey) }
          : { chip: 'chip red', label: t('retiredModel.badge'), hint: retiredReasonText(t, retired) };
        const isOn = selected.has(m.id);
        return (
          <li key={m.id} className={`model-row${isOn ? ' on' : ''}`}>
            <label className="model-check">
              <input type="checkbox" checked={isOn} disabled={retired !== null} onChange={() => onToggle(m.id)} aria-label={t('tournament.picker.select', { name: m.name })} />
              <span className="model-name">{m.name}</span>
              <span className="t-mono muted model-hash">#{m.hash.slice(0, 6)}</span>
              {retired !== null && <span className="t-cap">{status.hint}</span>}
            </label>
            <span className={status.chip} title={status.hint}>{status.label}</span>
            {retired === null && uploadEligibility(m) === 'unregistered' && (
              <button className="btn sm" disabled={registeringId !== null} onClick={() => onRegister(m.id)}>
                <Icon name="globe" size={12} /> {registeringId === m.id ? t('tournament.picker.registering') : t('tournament.picker.registerOnline')}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
};
