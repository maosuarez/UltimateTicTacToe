import { useTranslation } from 'react-i18next';
import type { GameState } from '@ultimate-tricki/types';
import { ProgressBar } from '@/components/ui';
import { MetaBoard } from '@/components/game/MetaBoard';

interface BoardsOverviewProps {
  game: GameState;
  captureX: number;
  captureO: number;
}

export function BoardsOverview({ game, captureX, captureO }: BoardsOverviewProps): React.ReactElement {
  const { t } = useTranslation();
  const captureOpen = game.sb.filter((s) => !s.winner).length;
  return (
    <div className="card" style={{ padding: 14 }}>
      <div className="t-tag" style={{ marginBottom: 10 }}>{t('play.overview')}</div>
      <div className="row" style={{ alignItems: 'flex-start', gap: 12 }}>
        <MetaBoard game={game} size={96} blueColor="var(--blue)" redColor="var(--red)" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
          <div>
            <div className="row" style={{ marginBottom: 3 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--blue-text)' }}>X</span>
              <div className="spacer" />
              <span className="t-mono" style={{ fontSize: 11, color: 'var(--text-2)' }}>{captureX}/9</span>
            </div>
            <ProgressBar value={captureX} max={9} color="var(--blue)" />
          </div>
          <div>
            <div className="row" style={{ marginBottom: 3 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--red-text)' }}>O</span>
              <div className="spacer" />
              <span className="t-mono" style={{ fontSize: 11, color: 'var(--text-2)' }}>{captureO}/9</span>
            </div>
            <ProgressBar value={captureO} max={9} color="var(--red)" />
          </div>
          <div>
            <div className="row" style={{ marginBottom: 3 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-3)' }}>{t('play.open')}</span>
              <div className="spacer" />
              <span className="t-mono" style={{ fontSize: 11, color: 'var(--text-2)' }}>{captureOpen}/9</span>
            </div>
            <ProgressBar value={captureOpen} max={9} color="var(--text-3)" />
          </div>
        </div>
      </div>
    </div>
  );
}
