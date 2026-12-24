import React from 'react';
import { useTranslation } from 'react-i18next';
import { useFormat } from '@/hooks/useFormat';
import { Icon, Switch } from '@/components/ui';
import { useSettingsStore } from '@/stores/settingsStore';
import { SettingsGroup, SettingsRow } from '@/components/settings/SettingsGroup';

export function SettingsAudio(): React.ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  const { colorX, volumeMaster, volumeSfx, mutedAll, setVolumeMaster, setVolumeSfx, setMutedAll } =
    useSettingsStore();

  return (
    <div>
      <h1 className="t-h1" style={{ marginBottom: 10 }}>{t('settings.audio.title')}</h1>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6, marginBottom: 18 }}>
        <span className="chip amber"><Icon name="info" size={11} /> {t('settings.audio.statusChip')}</span>
        <span className="t-cap">{t('settings.audio.statusNote')}</span>
      </div>
      <SettingsGroup title={t('settings.audio.mixGroup')}>
        <SettingsRow
          label={t('settings.audio.muteAll')}
          desc={t('settings.audio.muteAllDesc')}
          control={<Switch on={mutedAll} onChange={setMutedAll} label={t('settings.audio.muteAll')} />}
        />
        <SettingsRow
          label={t('settings.audio.masterVolume')}
          desc={t('settings.audio.masterDesc', { percent: format.percent(volumeMaster / 100) })}
          control={
            <input
              type="range"
              aria-label={t('settings.audio.masterVolume')}
              min={0}
              max={100}
              value={volumeMaster}
              onChange={(e) => setVolumeMaster(Number(e.target.value))}
              style={{ width: 180, accentColor: colorX }}
            />
          }
        />
        <SettingsRow
          label={t('settings.audio.sfxVolume')}
          desc={`${t('settings.audio.sfxDesc')} · ${volumeSfx}%`}
          last
          control={
            <input
              type="range"
              aria-label={t('settings.audio.sfxVolume')}
              min={0}
              max={100}
              value={volumeSfx}
              onChange={(e) => setVolumeSfx(Number(e.target.value))}
              style={{ width: 180, accentColor: colorX }}
            />
          }
        />
      </SettingsGroup>
    </div>
  );
}
