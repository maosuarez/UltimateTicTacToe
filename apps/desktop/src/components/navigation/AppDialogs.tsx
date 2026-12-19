import { useEffect, useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { ScreenName } from '@ultimate-tricki/types';
import { useSettingsStore } from '@/stores/settingsStore';
import { Dialog, Icon, ProgressBar, Switch } from '@/components/ui';

interface ReconnectDialogProps {
  onClose: () => void;
}

export const ReconnectDialog: FC<ReconnectDialogProps> = ({ onClose }) => {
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
        <div id="reconnect-title" style={{ fontWeight: 700, fontSize: 16 }}>Reconnecting…</div>
        <div className="t-cap" style={{ marginTop: 4 }}>Attempt 2/5 · last ping: 482ms · 14s remaining</div>
      </div>
      <ProgressBar value={pct} />
      <button className="btn ghost" style={{ width: '100%' }} onClick={onClose}>Cancel</button>
    </Dialog>
  );
};

interface DisconnectedDialogProps {
  onBack: () => void;
  navigate: (s: ScreenName) => void;
}

/** Cannot be dismissed: the player picks one of its two ways out. */
export const DisconnectedDialog: FC<DisconnectedDialogProps> = ({ onBack, navigate }) => (
  <Dialog labelledBy="disconnected-title" describedBy="disconnected-body" width="360px" zIndex={60} backdrop="var(--bg)" style={{ alignItems: 'center', textAlign: 'center', background: 'transparent', border: 0, gap: 20 }}>
    <div style={{ width: 72, height: 72, borderRadius: '50%', background: 'var(--danger-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--danger-text)' }}>
      <Icon name="wifi" size={32} />
    </div>
    <div>
      <div id="disconnected-title" className="t-display">Connection Lost</div>
      <div id="disconnected-body" className="t-cap" style={{ marginTop: 8 }}>
        Lost connection with server. Check your network connection and try again.
      </div>
    </div>
    <div style={{ display: 'flex', gap: 10 }}>
      <button className="btn ghost" onClick={() => { onBack(); navigate('home'); }}>Back to Home</button>
      <button className="btn primary" onClick={onBack}>Reconnect</button>
    </div>
  </Dialog>
);

interface QuickSettingsDialogProps {
  onClose: () => void;
}

export const QuickSettingsDialog: FC<QuickSettingsDialogProps> = ({ onClose }) => {
  const { t } = useTranslation();
  const { showCoordinates, setShowCoordinates, highlightLastMove, setHighlightLastMove, mutedAll, setMutedAll } = useSettingsStore();
  const rows = [
    { label: 'Show coordinates', value: showCoordinates, onChange: setShowCoordinates },
    { label: 'Highlight last move', value: highlightLastMove, onChange: setHighlightLastMove },
    { label: 'Mute audio', value: mutedAll, onChange: setMutedAll },
  ];
  return (
    <Dialog labelledBy="quick-settings-title" onClose={onClose} width="340px" style={{ padding: 24, gap: 4 }}>
      <h2 id="quick-settings-title" style={{ margin: '0 0 8px', fontWeight: 700, fontSize: 15 }}>Quick Settings</h2>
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
