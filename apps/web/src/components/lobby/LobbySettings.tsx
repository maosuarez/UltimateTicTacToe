'use client';

import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/ui';
import { useNetworkStore } from '@/stores/network.store';

function SettingRow({ icon, label, value }: { icon: string; label: string; value: string }): React.ReactElement {
  return (
    <div className="row" style={{ padding: '10px 12px', background: 'var(--surface-2)', borderRadius: 8, border: '1px solid var(--border)', gap: 10 }}>
      <Icon name={icon} size={16} style={{ color: 'var(--text-3)' }} />
      <div>
        <div className="t-cap">{label}</div>
        <div style={{ fontSize: 13, fontWeight: 600 }}>{value}</div>
      </div>
    </div>
  );
}

/** Who can enter the room and the kind of match it is for. */
export function LobbySettings(): React.ReactElement {
  const { t } = useTranslation();
  const isPublic = useNetworkStore((s) => s.isPublic);
  return (
    <div className="card" style={{ padding: 18 }}>
      <div className="t-h2" style={{ marginBottom: 14 }}>{t('lobby.matchSettings')}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
        <SettingRow icon={isPublic ? 'globe' : 'lock'} label={t('lobby.privacy')} value={t(isPublic ? 'lobby.publicList' : 'lobby.inviteOnly')} />
        <SettingRow icon="gamepad" label={t('lobby.mode')} value={t(isPublic ? 'lobby.onlinePublic' : 'lobby.onlinePrivate')} />
      </div>
    </div>
  );
}
