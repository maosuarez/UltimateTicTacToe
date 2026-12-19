import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/ui';
import { useMatchPlayers } from '@/hooks/useMatchPlayers';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { RatedChip } from '@/components/game/RatedChip';
import { RatedMismatch } from '@/components/game/RatedMismatch';
import { BoardsOverview } from './BoardsOverview';
import { PlayerCard } from './PlayerCard';

/** Left column of the match screen: mode, players with their clocks, connection and captured boards. */
export function MatchInfoPanel(): React.ReactElement {
  const { game, mode } = useGameStore();
  const { t } = useTranslation();
  const online = mode === 'online';
  const netStatus = useNetworkStore((s) => s.status);
  const [x, o] = useMatchPlayers();

  return (
    <div className="game-panel-left" style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
      <div className="card row wrap" style={{ padding: 12, gap: 8 }}>
        <span className="chip blue">
          <Icon name={online ? 'globe' : 'bolt'} size={11} />
          {t(online ? 'game.modeOnline' : 'game.modeLocal')}
        </span>
        {online && <RatedChip />}
        {online && (
          <span className={`chip ${netStatus === 'connected' ? 'green' : 'amber'}`}>
            <Icon name="wifi" size={11} />
            {t(netStatus === 'connected' ? 'game.connected' : 'lobby.connecting')}
          </span>
        )}
        <RatedMismatch />
      </div>

      <PlayerCard {...o} />
      <PlayerCard {...x} />

      <BoardsOverview game={game} captureX={x.captures} captureO={o.captures} />

      <div className="spacer" />
    </div>
  );
}
