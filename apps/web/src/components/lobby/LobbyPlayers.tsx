'use client';

import { useTranslation } from 'react-i18next';
import { Icon, AccountAvatar } from '@/components/ui';
import { Mark } from '@/components/game/Mark';
import { useNetworkStore } from '@/stores/network.store';
import type { Player } from '@ultimate-tricki/types';

export function LobbyPlayers(): React.ReactElement {
  const { t } = useTranslation();
  const players = useNetworkStore((s) => s.players);
  const myPlayerId = useNetworkStore((s) => s.myPlayerId);
  const myUserId = useNetworkStore((s) => s.myUserId);
  const opponentUserId = useNetworkStore((s) => s.opponentUserId);

  return (
    <div className="card" style={{ padding: 18 }}>
      <div className="row" style={{ marginBottom: 14 }}>
        <div className="t-h2">{t('lobby.players')}</div>
        <span className="chip">{players.length} / 2</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {players.map((p) => (
          <div key={p.playerId} className="row wrap lobby-player" style={{
            padding: '12px 14px', borderRadius: 10,
            background: p.playerId === myPlayerId ? 'rgba(59,130,246,.05)' : 'var(--surface-2)',
            border: p.playerId === myPlayerId ? '1px solid rgba(59,130,246,.25)' : '1px solid var(--border)',
          }}>
            <AccountAvatar name={p.name} userId={p.userId ?? (p.playerId === myPlayerId ? myUserId : opponentUserId)} size={36} status="online"
              gradient={p.side === 'X'
                ? 'linear-gradient(140deg,var(--blue),color-mix(in srgb, var(--blue) 75%, black))'
                : p.side === 'O'
                  ? 'linear-gradient(140deg,var(--red),color-mix(in srgb, var(--red) 75%, black))'
                  : 'linear-gradient(140deg,#71717A,#3F3F46)'} />
            <div style={{ minWidth: 0 }}>
              <div className="row wrap" style={{ gap: 8 }}>
                <b style={{ fontSize: 14 }}>{p.name}</b>
                {p.playerId === myPlayerId && <span className="chip" style={{ fontSize: 9 }}>{t('lobby.you')}</span>}
                {p.isHost && <span className="chip amber"><Icon name="crown" size={11} /> {t('lobby.host')}</span>}
              </div>
              <div className="t-cap t-mono">{p.elo > 0 ? `ELO ${p.elo}` : '—'}</div>
            </div>
            <div className="spacer" />
            {p.side && (
              <div style={{ width: 28, height: 28, borderRadius: 6, background: p.side === 'X' ? 'rgba(59,130,246,.15)' : 'rgba(239,68,68,.15)', display: 'grid', placeItems: 'center' }}>
                <Mark player={p.side as Player} size={20} blue="var(--blue)" red="var(--red)" />
              </div>
            )}
            {p.ready ? <span className="chip green"><Icon name="check" size={11} /> {t('lobby.readyChip')}</span> : <span className="chip">{t('lobby.waiting')}</span>}
          </div>
        ))}
        {players.length < 2 && (
          <div className="row" style={{ padding: '12px 14px', borderRadius: 10, border: '1px dashed var(--border-hi)', color: 'var(--text-3)', justifyContent: 'center', gap: 8 }}>
            <Icon name="plus" size={14} /> <span style={{ fontSize: 13 }}>{t('lobby.waitingForOpponent')}</span>
          </div>
        )}
      </div>
    </div>
  );
}
