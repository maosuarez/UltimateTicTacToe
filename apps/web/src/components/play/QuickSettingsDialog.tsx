'use client';

import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { useGameStore } from '@/stores/gameStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { Dialog, Switch } from '@/components/ui';

interface QuickSettingsDialogProps {
  onClose: () => void;
}

export const QuickSettingsDialog: FC<QuickSettingsDialogProps> = ({ onClose }) => {
  const { t } = useTranslation();
  const settings = useSettingsStore();
  const mode = useGameStore((s) => s.mode);
  const rows: Array<{ label: string; hint?: string; value: boolean; onChange: (on: boolean) => void }> = [
    { label: t('settings.gameplay.confirmMoves'), hint: t('settings.gameplay.confirmMovesDesc'), value: settings.confirmMoves, onChange: settings.setConfirmMoves },
    { label: t('dialogs.highlightLastMove'), value: settings.highlightLastMove, onChange: settings.setHighlightLastMove },
    { label: t('dialogs.showCoordinates'), value: settings.showCoordinates, onChange: settings.setShowCoordinates },
    // Online always asks, whatever the setting says.
    ...(mode === 'online' ? [] : [{ label: t('settings.gameplay.confirmResign'), value: settings.confirmResign, onChange: settings.setConfirmResign }]),
    { label: t('dialogs.muteAudio'), value: settings.mutedAll, onChange: settings.setMutedAll },
  ];
  return (
    <Dialog over="match" labelledBy="quick-settings-title" onClose={onClose} width="380px" style={{ padding: 24, gap: 4 }}>
      <h2 id="quick-settings-title" style={{ margin: '0 0 8px', fontWeight: 700, fontSize: 15 }}>{t('dialogs.quickSettings')}</h2>
      {rows.map((row) => (
        <div key={row.label} className="row" style={{ padding: '8px 0' }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13.5 }}>{row.label}</div>
            {row.hint !== undefined && <div className="t-cap">{row.hint}</div>}
          </div>
          <Switch on={row.value} onChange={row.onChange} label={row.label} />
        </div>
      ))}
      <button className="btn" style={{ marginTop: 12 }} onClick={onClose}>{t('common.close')}</button>
    </Dialog>
  );
};
