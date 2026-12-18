import { Icon } from '@/components/ui';
import { useMatchPlayers } from '@/hooks/useMatchPlayers';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { BoardsOverview } from './BoardsOverview';
import { PlayerCard } from './PlayerCard';

/** Left column of the match screen: mode, players with their clocks, connection and captured boards. */
export function MatchInfoPanel(): React.ReactElement {
  const { game, playerX, playerO, mode } = useGameStore();
  const netStatus = useNetworkStore((s) => s.status);
  const [x, o] = useMatchPlayers();

  return (
    <div className="game-panel-left" style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
      <div className="card" style={{ padding: 14 }}>
        <div className="row" style={{ marginBottom: 10 }}>
          <span className="chip blue">
            <Icon name={mode === 'online' ? 'globe' : 'bolt'} size={11} />
            {mode === 'online' ? 'Online' : 'Local'}
          </span>
          <div className="spacer" />
          <span className="t-cap t-mono">{mode === 'online' ? 'ONLINE' : 'LOCAL'}</span>
        </div>
        <div className="t-tag" style={{ marginBottom: 4 }}>Mode</div>
        <div style={{ fontSize: 14, fontWeight: 600 }}>{playerX} vs {playerO}</div>
      </div>

      <PlayerCard {...o} />
      <PlayerCard {...x} />

      <div className="card" style={{ padding: 12 }}>
        <div className="row" style={{ marginBottom: 8 }}>
          <Icon name="wifi" size={14} style={{ color: mode === 'online' && netStatus !== 'connected' ? 'var(--amber)' : 'var(--green)' }} />
          <span style={{ fontSize: 12, fontWeight: 600 }}>{mode === 'online' ? (netStatus === 'connected' ? 'Online match' : 'Connecting…') : 'Local mode'}</span>
          <div className="spacer" />
          <span className="t-cap t-mono">{mode === 'online' ? 'live' : '0 ms'}</span>
        </div>
        <div className="row">
          <span className="t-cap">{mode === 'online' ? 'Peer-to-peer room' : 'Zero latency'}</span><div className="spacer" />
          <span className="t-cap t-mono">{mode === 'online' ? 'online match' : 'local match'}</span>
        </div>
      </div>

      <BoardsOverview game={game} captureX={x.captures} captureO={o.captures} />

      <div className="spacer" />
    </div>

  );
}
