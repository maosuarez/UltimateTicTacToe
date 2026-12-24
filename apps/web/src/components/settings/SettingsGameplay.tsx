'use client';

import { useTranslation } from 'react-i18next';
import { Switch } from '@/components/ui';
import { SettingsGroup, SettingsRow } from '@/components/settings/SettingsGroup';
import { useSettingsStore } from '@/stores/settingsStore';

export function SettingsGameplay(): React.ReactElement {
  const { t } = useTranslation();
  const {
    showCoordinates, highlightLastMove, confirmResign, confirmMoves,
    setShowCoordinates, setHighlightLastMove, setConfirmResign, setConfirmMoves,
  } = useSettingsStore();

  return (
    <div>
      <h1 className="t-h1" style={{ marginBottom: 18 }}>{t('settings.gameplay.title')}</h1>
      <SettingsGroup title={t('settings.gameplay.behaviorGroup')}>
        <SettingsRow
          label={t('settings.gameplay.showCoordinates')}
          desc={t('settings.gameplay.showCoordinatesDesc')}
          control={<Switch label={t('settings.gameplay.showCoordinates')} on={showCoordinates} onChange={setShowCoordinates} />}
        />
        <SettingsRow
          label={t('settings.gameplay.highlightLastMove')}
          desc={t('settings.gameplay.highlightLastMoveDesc')}
          control={<Switch label={t('settings.gameplay.highlightLastMove')} on={highlightLastMove} onChange={setHighlightLastMove} />}
        />
        <SettingsRow
          label={t('settings.gameplay.confirmMoves')}
          desc={t('settings.gameplay.confirmMovesDesc')}
          control={<Switch label={t('settings.gameplay.confirmMoves')} on={confirmMoves} onChange={setConfirmMoves} />}
        />
        <SettingsRow
          label={t('settings.gameplay.confirmResign')}
          desc={t('settings.gameplay.confirmResignDesc')}
          last
          control={<Switch label={t('settings.gameplay.confirmResign')} on={confirmResign} onChange={setConfirmResign} />}
        />
      </SettingsGroup>
    </div>
  );
}
