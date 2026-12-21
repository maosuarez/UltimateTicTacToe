import { useEffect, useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { ScreenName } from '@ultimate-tricki/types';
import { useSettingsStore } from '@/stores/settingsStore';
import { Dialog, Icon, ProgressBar, Switch } from '@/components/ui';

interface ReconnectDialogProps {
  onClose: () => void;
}

export const ReconnectDialog: FC<ReconnectDialogProps> = ({ onClose }) => {
  const { t } = useTranslation();
  const [pct, setPct] = useState(38);

  useEffect(() => {
    if (pct >= 100) return;
    const id = setInterval(() => setPct((p) => Math.min(p + 4, 100)), 200);
    return () => clearInterval(id);
  }, [pct]);

  return (
    <Dialog labelledBy="reconnect-title" onClose={onClose} width="320px" style={{ alignItems: 'center', textAlign: 'center' }}>
      <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="wifi" size={24} />
      </div>
      <div>
        <div id="reconnect-title" style={{ fontWeight: 700, fontSize: 16 }}>{t('dialogs.reconnecting')}</div>
        <div className="t-cap" style={{ marginTop: 4 }}>{t('dialogs.reconnectAttempt', { attempt: 2, max: 5, ping: 482, seconds: 14 })}</div>
      </div>
      <ProgressBar value={pct} />
      <button className="btn ghost" style={{ width: '100%' }} onClick={onClose}>{t('common.cancel')}</button>
    </Dialog>
  );
};

interface DisconnectedDialogProps {
  onBack: () => void;
  navigate: (s: ScreenName) => void;
}

/** Cannot be dismissed: the player picks one of its two ways out. */
export const DisconnectedDialog: FC<DisconnectedDialogProps> = ({ onBack, navigate }) => {
  const { t } = useTranslation();
  return (
  <Dialog labelledBy="disconnected-title" describedBy="disconnected-body" width="360px" zIndex={60} backdrop="var(--bg)" style={{ alignItems: 'center', textAlign: 'center', background: 'transparent', border: 0, gap: 20 }}>
    <div style={{ width: 72, height: 72, borderRadius: '50%', background: 'var(--danger-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--danger-text)' }}>
      <Icon name="wifi" size={32} />
    </div>
    <div>
      <div id="disconnected-title" className="t-display">{t('dialogs.connectionLost')}</div>
      <div id="disconnected-body" className="t-cap" style={{ marginTop: 8 }}>
        {t('dialogs.connectionLostBody')}
      </div>
    </div>
    <div style={{ display: 'flex', gap: 10 }}>
      <button className="btn ghost" onClick={() => { onBack(); navigate('home'); }}>{t('dialogs.backHome')}</button>
      <button className="btn primary" onClick={onBack}>{t('dialogs.reconnect')}</button>
    </div>
  </Dialog>
  );
};

interface QuickSettingsDialogProps {
  onClose: () => void;
}

export const QuickSettingsDialog: FC<QuickSettingsDialogProps> = ({ onClose }) => {
  const { t } = useTranslation();
  const { showCoordinates, setShowCoordinates, highlightLastMove, setHighlightLastMove, mutedAll, setMutedAll } = useSettingsStore();
  const rows = [
    { label: t('dialogs.showCoordinates'), value: showCoordinates, onChange: setShowCoordinates },
    { label: t('dialogs.highlightLastMove'), value: highlightLastMove, onChange: setHighlightLastMove },
    { label: t('dialogs.muteAudio'), value: mutedAll, onChange: setMutedAll },
  ];
  return (
    <Dialog labelledBy="quick-settings-title" onClose={onClose} width="340px" style={{ padding: 24, gap: 4 }}>
      <h2 id="quick-settings-title" style={{ margin: '0 0 8px', fontWeight: 700, fontSize: 15 }}>{t('dialogs.quickSettings')}</h2>
      {rows.map((row) => (
        <div key={row.label} className="row" style={{ padding: '8px 0' }}>
          <span style={{ fontSize: 13.5 }}>{row.label}</span>
          <div className="spacer" />
          <Switch on={row.value} onChange={row.onChange} label={row.label} />
        </div>
      ))}
      <button className="sr-only" onClick={onClose}>{t('common.close')}</button>
    </Dialog>
  );
};
