import React from 'react';
import { useTranslation } from 'react-i18next';
import { Switch } from '@/components/ui';
import { useSettingsStore } from '@/stores/settingsStore';
import { SettingsGroup, SettingsRow } from '@/components/settings/SettingsGroup';

export function SettingsGameplay(): React.ReactElement {
  const { t } = useTranslation();
  const {
    showCoordinates,
    highlightLastMove,
    confirmResign,
    confirmMoves,
    setShowCoordinates,
    setHighlightLastMove,
    setConfirmResign,
    setConfirmMoves,
  } = useSettingsStore();

  return (
    <div>
      <h1 className="t-h1" style={{ marginBottom: 18 }}>{t('settings.gameplay.title')}</h1>
      <SettingsGroup title={t('settings.gameplay.behaviorGroup')}>
        <SettingsRow
          label={t('settings.gameplay.showCoordinates')}
          desc={t('settings.gameplay.showCoordinatesDesc')}
          control={<Switch on={showCoordinates} onChange={setShowCoordinates} label={t('settings.gameplay.showCoordinates')} />}
        />
        <SettingsRow
          label={t('settings.gameplay.highlightLastMove')}
          desc={t('settings.gameplay.highlightLastMoveDesc')}
          control={<Switch on={highlightLastMove} onChange={setHighlightLastMove} label={t('settings.gameplay.highlightLastMove')} />}
        />
        <SettingsRow
          label={t('settings.gameplay.confirmMoves')}
          desc={t('settings.gameplay.confirmMovesDesc')}
          control={<Switch on={confirmMoves} onChange={setConfirmMoves} label={t('settings.gameplay.confirmMoves')} />}
        />
        <SettingsRow
          label={t('settings.gameplay.confirmResign')}
          desc={t('settings.gameplay.confirmResignDesc')}
          last
          control={<Switch on={confirmResign} onChange={setConfirmResign} label={t('settings.gameplay.confirmResign')} />}
        />
      </SettingsGroup>
    </div>
  );
}
