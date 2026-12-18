import { formatClock } from '@ultimate-tricki/game-core';
import { Icon } from '@/components/ui';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { BoardsOverview } from './BoardsOverview';
import { PlayerCard } from './PlayerCard';

/** Left column of the match screen: mode, players with their clocks, connection and captured boards. */
export function MatchInfoPanel(): React.ReactElement {
  const { game, playerX, playerO, mode, timeX, timeO, timeControl, localSide } = useGameStore();
  const { mySide: onlineSide, status: netStatus } = useNetworkStore();
  const mySide = mode === 'online' ? onlineSide : localSide;
  const captureX = game.sb.filter((s) => s.winner === 'X').length;
  const captureO = game.sb.filter((s) => s.winner === 'O').length;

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

      <PlayerCard name={playerO} color="var(--red)" side="O" timeLabel={formatClock(timeO, timeControl)} active={game.turn === 'O'} captures={captureO} isYou={mySide === 'O'} />
      <PlayerCard name={playerX} color="var(--blue)" side="X" timeLabel={formatClock(timeX, timeControl)} active={game.turn === 'X'} captures={captureX} isYou={mySide === 'X'} />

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

      <BoardsOverview game={game} captureX={captureX} captureO={captureO} />

      <div className="spacer" />
    </div>

  );
}
