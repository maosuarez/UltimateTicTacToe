import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/ui';
import { Board } from '@/components/game/Board';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { useSettingsStore } from '@/stores/settingsStore';
import { PlayerBar } from './PlayerBar';

interface BoardPanelProps {
  onMove: (sb: number, cell: number) => void;
  onResign: () => void;
}

/** Center column of the match screen: whose turn it is, Resign and the board. */
export function BoardPanel({ onMove, onResign }: BoardPanelProps): React.ReactElement {
  const { t } = useTranslation();
  const { game, playerX, playerO, gameWinner, mode } = useGameStore();
  const mySide = useNetworkStore((s) => s.mySide);
  const { showCoordinates, highlightLastMove } = useSettingsStore();
  const canInteract = gameWinner === null && (mode !== 'online' || game.turn === mySide);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0 }}>
      <div className="row" style={{ marginBottom: 12 }}>
        <div style={{ minWidth: 0 }}>
          <div className="t-h3" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ flexShrink: 0, width: 8, height: 8, borderRadius: '50%', background: game.turn === 'X' ? 'var(--blue)' : 'var(--red)' }} />
            <span className="play-turn">{t('play.turn', { name: game.turn === 'X' ? playerX : playerO })}</span>
          </div>
          <div className="t-cap" style={{ marginTop: 2 }}>
            {game.activeSb !== null
              ? t('play.mustPlayIn', { board: ['↖', '↑', '↗', '←', '●', '→', '↙', '↓', '↘'][game.activeSb] })
              : t('play.anyBoard')}
          </div>
        </div>
        <div className="spacer" />
        <button className="btn danger sm" onClick={onResign}><Icon name="flag" size={13} /> {t('game.resign')}</button>
      </div>

      <PlayerBar />

      <div style={{ flex: 1, display: 'grid', placeItems: 'center', minHeight: 0 }}>
        <div className="board-box">
          <Board
            game={game}
            canInteract={canInteract}
            onMove={onMove}
            showCoordinates={showCoordinates}
            highlightLastMove={highlightLastMove}
          />
        </div>
      </div>
    </div>
  );
}
